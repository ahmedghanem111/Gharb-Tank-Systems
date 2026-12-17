import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Plus, Trash2, Upload, X } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Brand, Category, Product } from '../../types';
import { useToast } from '../../context/ToastContext';
import { CustomSelect } from '../../components/ui/CustomSelect';

interface ProductFormState {
  nameAr: string;
  nameEn: string;
  slug: string;
  sku: string;
  descriptionAr: string;
  category: string;
  brand: string;
  unit: string;
  minimumOrderQuantity: number;
  pricingMode: 'quotation' | 'public';
  price: string;
  currency: string;
  availability: 'in_stock' | 'upon_request' | 'out_of_stock';
  showAvailability: boolean;
  safetyInfoAr: string;
  isActive: boolean;
  isFeatured: boolean;
  seoTitle: string;
  seoDescription: string;
  images: Array<{ url: string; alt: string; isMain: boolean }>;
  specifications: Array<{ keyAr: string; valueAr: string }>;
  packagingOptions: Array<{ labelAr: string; unit: string; minOrderQty: number }>;
  technicalDocuments: Array<{ title: string; url: string }>;
  safetyDocuments: Array<{ title: string; url: string }>;
}

const emptyForm: ProductFormState = {
  nameAr: '',
  nameEn: '',
  slug: '',
  sku: '',
  descriptionAr: '',
  category: '',
  brand: '',
  unit: 'جركن 20 لتر',
  minimumOrderQuantity: 1,
  pricingMode: 'public',
  price: '',
  currency: 'EGP',
  availability: 'in_stock',
  showAvailability: true,
  safetyInfoAr: '',
  isActive: true,
  isFeatured: false,
  seoTitle: '',
  seoDescription: '',
  images: [],
  specifications: [],
  packagingOptions: [{ labelAr: 'جركن 20 لتر', unit: 'جركن', minOrderQty: 1 }],
  technicalDocuments: [],
  safetyDocuments: [],
};

export const AdminProductsPage: React.FC = () => {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ProductFormState>(emptyForm);

  const { data: productsData, isLoading } = useQuery({
    queryKey: ['admin-products', search],
    queryFn: async () => {
      const qs = new URLSearchParams({ limit: '50' });
      if (search.trim()) qs.set('search', search.trim());
      return apiRequest<{ success: boolean; data: Product[] }>(`/admin/products?${qs.toString()}`, {
        isAdmin: true,
      });
    },
  });

  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: Category[] }>('/admin/categories', {
        isAdmin: true,
      });
      return res.data;
    },
  });

  const { data: brands } = useQuery({
    queryKey: ['admin-brands'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: Brand[] }>('/admin/brands', {
        isAdmin: true,
      });
      return res.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const numericPrice = form.price.trim() !== '' ? Number(form.price) : null;
      const payload = {
        ...form,
        brand: form.brand || null,
        price: numericPrice,
      };
      if (editingId) {
        return apiRequest(`/admin/products/${editingId}`, {
          method: 'PUT',
          isAdmin: true,
          body: JSON.stringify(payload),
        });
      }
      return apiRequest('/admin/products', {
        method: 'POST',
        isAdmin: true,
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
      showToast(editingId ? 'تم تحديث المنتج بنجاح' : 'تم إنشاء المنتج بنجاح');
      setModalOpen(false);
    },
    onError: (err) => {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ المنتج', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest(`/admin/products/${id}`, { method: 'DELETE', isAdmin: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      showToast('تم حذف المنتج');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'تعذر الحذف', 'error'),
  });

  const bulkMutation = useMutation({
    mutationFn: async (isActive: boolean) =>
      apiRequest('/admin/products/bulk-status', {
        method: 'PATCH',
        isAdmin: true,
        body: JSON.stringify({ ids: selectedIds, isActive }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      setSelectedIds([]);
      showToast('تم تحديث حالة المنتجات المحددة');
    },
  });

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm, category: categories?.[0]?._id || '' });
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditingId(p._id);
    setForm({
      nameAr: p.nameAr,
      nameEn: p.nameEn || '',
      slug: p.slug,
      sku: p.sku,
      descriptionAr: p.descriptionAr,
      category: typeof p.category === 'object' ? p.category._id : String(p.category),
      brand: p.brand && typeof p.brand === 'object' ? p.brand._id : '',
      unit: p.unit,
      minimumOrderQuantity: p.minimumOrderQuantity,
      pricingMode: p.pricingMode,
      price: p.price != null ? String(p.price) : '',
      currency: p.currency || 'EGP',
      availability: p.availability,
      showAvailability: p.showAvailability,
      safetyInfoAr: p.safetyInfoAr || '',
      isActive: p.isActive,
      isFeatured: p.isFeatured,
      seoTitle: p.seoTitle || '',
      seoDescription: p.seoDescription || '',
      images: (p.images || []).map((i) => ({ url: i.url, alt: i.alt || '', isMain: i.isMain })),
      specifications: p.specifications || [],
      packagingOptions: p.packagingOptions || [],
      technicalDocuments: p.technicalDocuments || [],
      safetyDocuments: p.safetyDocuments || [],
    });
    setModalOpen(true);
  };

  const handleFileUpload = async (file: File, kind: 'image' | 'tds' | 'sds') => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const endpoint = kind === 'image' ? '/admin/upload/image' : '/admin/upload/document';
      const res = await apiRequest<{ success: boolean; data: { url: string } }>(endpoint, {
        method: 'POST',
        isAdmin: true,
        body: fd,
      });
      if (kind === 'image') {
        setForm((prev) => ({
          ...prev,
          images: [...prev.images, { url: res.data.url, alt: prev.nameAr, isMain: prev.images.length === 0 }],
        }));
      } else if (kind === 'tds') {
        setForm((prev) => ({
          ...prev,
          technicalDocuments: [...prev.technicalDocuments, { title: file.name, url: res.data.url }],
        }));
      } else {
        setForm((prev) => ({
          ...prev,
          safetyDocuments: [...prev.safetyDocuments, { title: file.name, url: res.data.url }],
        }));
      }
      showToast('تم رفع الملف بنجاح');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل رفع الملف', 'error');
    }
  };

  const isImageDocument = (url: string) => /\.(jpe?g|png|webp)$/i.test(url.split('?')[0]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#202B25]">إدارة المنتجات</h1>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة منتج جديد</span>
        </button>
      </div>

      {/* Search & Bulk Actions */}
      <div className="bg-white border border-[#E3E9E4] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث باسم المنتج أو الكود..."
          className="w-full sm:w-72 bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm"
        />
        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#758078]">تم تحديد {selectedIds.length}:</span>
            <button
              type="button"
              onClick={() => bulkMutation.mutate(true)}
              className="px-3 py-1.5 rounded bg-[#EAF2ED] text-[#145333] font-semibold"
            >
              تفعيل
            </button>
            <button
              type="button"
              onClick={() => bulkMutation.mutate(false)}
              className="px-3 py-1.5 rounded bg-amber-50 text-amber-800 font-semibold"
            >
              إلغاء التفعيل
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E3E9E4] rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-[#F5F7F5] text-xs text-[#758078] border-b border-[#E3E9E4]">
            <tr>
              <th className="p-3 w-8"></th>
              <th className="p-3">المنتج</th>
              <th className="p-3">SKU</th>
              <th className="p-3">القسم</th>
              <th className="p-3">التسعير</th>
              <th className="p-3">الحالة</th>
              <th className="p-3">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3E9E4]">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#758078]">جاري التحميل...</td>
              </tr>
            ) : (
              productsData?.data.map((p) => (
                <tr key={p._id} className="hover:bg-[#F5F7F5]/50">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(p._id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, p._id] : prev.filter((id) => id !== p._id)
                        )
                      }
                    />
                  </td>
                  <td className="p-3">
                    <div className="font-semibold text-[#202B25]">{p.nameAr}</div>
                    {p.nameEn && <div className="text-xs text-[#758078] ltr-num">{p.nameEn}</div>}
                  </td>
                  <td className="p-3 ltr-num text-xs">{p.sku}</td>
                  <td className="p-3 text-xs">{p.category?.nameAr}</td>
                  <td className="p-3 text-xs font-semibold text-[#145333]">
                    {p.pricingMode === 'public' && p.price != null
                      ? `${p.price.toLocaleString('en-US')} ${p.currency === 'EGP' ? 'ج.م' : p.currency}`
                      : 'عند الطلب'}
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        p.isActive ? 'bg-[#EAF2ED] text-[#145333]' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {p.isActive ? 'نشط' : 'مخفي'}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="p-1.5 rounded hover:bg-[#EAF2ED] text-[#145333]"
                        aria-label="تعديل"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`هل أنت متأكد من حذف "${p.nameAr}"؟`)) {
                            deleteMutation.mutate(p._id);
                          }
                        }}
                        className="p-1.5 rounded hover:bg-red-50 text-red-600"
                        aria-label="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Create/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E3E9E4] pb-3">
              <h2 className="text-lg font-bold">{editingId ? 'تعديل المنتج' : 'إضافة منتج جديد'}</h2>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold mb-1">اسم المنتج (عربي) *</label>
                <input
                  value={form.nameAr}
                  onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">اسم المنتج (إنجليزي)</label>
                <input
                  value={form.nameEn}
                  onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">الرابط (Slug) *</label>
                <input
                  value={form.slug}
                  onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase() })}
                  placeholder="industrial-acetone"
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">كود المنتج (SKU) *</label>
                <input
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                  placeholder="MGD-SOL-002"
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">القسم *</label>
                <CustomSelect
                  size="sm"
                  value={form.category}
                  onChange={(val) => setForm({ ...form, category: val })}
                  options={categories?.map((c) => ({ value: c._id, label: c.nameAr })) || []}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">العلامة التجارية</label>
                <CustomSelect
                  size="sm"
                  value={form.brand}
                  onChange={(val) => setForm({ ...form, brand: val })}
                  options={[
                    { value: '', label: 'بدون' },
                    ...(brands?.map((b) => ({ value: b._id, label: b.nameAr })) || []),
                  ]}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">الوحدة الأساسية *</label>
                <input
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">الحد الأدنى للطلب</label>
                <input
                  type="number"
                  min={1}
                  value={form.minimumOrderQuantity}
                  onChange={(e) =>
                    setForm({ ...form, minimumOrderQuantity: Math.max(1, parseInt(e.target.value || '1', 10)) })
                  }
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">نمط التسعير</label>
                <CustomSelect
                  size="sm"
                  value={form.pricingMode}
                  onChange={(val) => setForm({ ...form, pricingMode: val as 'quotation' | 'public' })}
                  options={[
                    { value: 'public', label: 'سعر معلن (يظهر للعملاء)' },
                    { value: 'quotation', label: 'تسعير عند الطلب (مخفي)' },
                  ]}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    السعر {form.pricingMode === 'public' ? '*' : '(اختياري)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="مثال: 1500"
                    className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">العملة</label>
                  <CustomSelect
                    size="sm"
                    value={form.currency}
                    onChange={(val) => setForm({ ...form, currency: val })}
                    options={[
                      { value: 'EGP', label: 'ج.م (EGP)' },
                      { value: 'USD', label: 'دولار (USD)' },
                      { value: 'SAR', label: 'ريال (SAR)' },
                      { value: 'EUR', label: 'يورو (EUR)' },
                    ]}
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">التوافر</label>
                <CustomSelect
                  size="sm"
                  value={form.availability}
                  onChange={(val) =>
                    setForm({ ...form, availability: val as ProductFormState['availability'] })
                  }
                  options={[
                    { value: 'in_stock', label: 'متوفر' },
                    { value: 'upon_request', label: 'حسب الطلب' },
                    { value: 'out_of_stock', label: 'غير متوفر حالياً' },
                  ]}
                />
              </div>
              <div className="flex items-center gap-4 pt-5">
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  />
                  نشط
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })}
                  />
                  منتج مميز
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">وصف المنتج (عربي) *</label>
              <textarea
                rows={3}
                value={form.descriptionAr}
                onChange={(e) => setForm({ ...form, descriptionAr: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg p-3 text-sm"
              />
            </div>

            {/* Images & Documents Upload */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-[#E3E9E4] pt-4 text-xs">
              <div>
                <label className="block font-semibold mb-2">صور المنتج ({form.images.length})</label>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#EAF2ED] text-[#145333] font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع صورة</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileUpload(f, 'image');
                    }}
                  />
                </label>
                <div className="flex flex-wrap gap-2 mt-2">
                  {form.images.map((img, i) => (
                    <div key={i} className="relative w-14 h-14 border rounded overflow-hidden">
                      <img src={img.url} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, images: form.images.filter((_, idx) => idx !== i) })
                        }
                        className="absolute top-0 right-0 bg-red-600 text-white p-0.5 text-[10px]"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-2">مستند TDS ({form.technicalDocuments.length})</label>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F5F7F5] border border-[#E3E9E4] font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع PDF أو صورة</span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileUpload(f, 'tds');
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
                <div className="mt-2 space-y-2">
                  {form.technicalDocuments.map((doc, i) => (
                    <div key={`${doc.url}-${i}`} className="flex items-center gap-2">
                      {isImageDocument(doc.url) ? <img src={doc.url} alt={doc.title} className="w-12 h-12 rounded object-cover" /> : <span className="text-xs">PDF</span>}
                      <span className="truncate">{doc.title}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-2">مستند SDS/MSDS ({form.safetyDocuments.length})</label>
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F5F7F5] border border-[#E3E9E4] font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>رفع PDF أو صورة</span>
                  <input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileUpload(f, 'sds');
                      e.currentTarget.value = '';
                    }}
                  />
                </label>
                <div className="mt-2 space-y-2">
                  {form.safetyDocuments.map((doc, i) => (
                    <div key={`${doc.url}-${i}`} className="flex items-center gap-2">
                      {isImageDocument(doc.url) ? <img src={doc.url} alt={doc.title} className="w-12 h-12 rounded object-cover" /> : <span className="text-xs">PDF</span>}
                      <span className="truncate">{doc.title}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Packaging Options */}
            <div className="border-t border-[#E3E9E4] pt-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">خيارات التعبئة</span>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      packagingOptions: [
                        ...form.packagingOptions,
                        { labelAr: 'برميل 200 لتر', unit: 'برميل', minOrderQty: 1 },
                      ],
                    })
                  }
                  className="text-xs text-[#145333] font-semibold"
                >
                  + إضافة عبوة
                </button>
              </div>
              {form.packagingOptions.map((pkg, idx) => (
                <div key={idx} className="grid grid-cols-3 gap-2 text-xs">
                  <input
                    value={pkg.labelAr}
                    onChange={(e) => {
                      const next = [...form.packagingOptions];
                      next[idx] = { ...next[idx], labelAr: e.target.value };
                      setForm({ ...form, packagingOptions: next });
                    }}
                    placeholder="مثال: جركن 20 لتر"
                    className="bg-[#F5F7F5] border border-[#E3E9E4] rounded px-2 py-1.5"
                  />
                  <input
                    value={pkg.unit}
                    onChange={(e) => {
                      const next = [...form.packagingOptions];
                      next[idx] = { ...next[idx], unit: e.target.value };
                      setForm({ ...form, packagingOptions: next });
                    }}
                    placeholder="الوحدة"
                    className="bg-[#F5F7F5] border border-[#E3E9E4] rounded px-2 py-1.5"
                  />
                  <input
                    type="number"
                    min={1}
                    value={pkg.minOrderQty}
                    onChange={(e) => {
                      const next = [...form.packagingOptions];
                      next[idx] = { ...next[idx], minOrderQty: parseInt(e.target.value || '1', 10) };
                      setForm({ ...form, packagingOptions: next });
                    }}
                    className="bg-[#F5F7F5] border border-[#E3E9E4] rounded px-2 py-1.5 ltr-num"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#E3E9E4]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg border border-[#E3E9E4] text-sm"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                className="px-6 py-2 rounded-lg bg-[#145333] text-white text-sm font-bold"
              >
                {saveMutation.isPending ? 'جاري الحفظ...' : 'حفظ المنتج'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
