import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Category } from '../../types';
import { useToast } from '../../context/ToastContext';

export const AdminCategoriesPage: React.FC = () => {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [editing, setEditing] = useState<Category | null>(null);
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [slug, setSlug] = useState('');
  const [descriptionAr, setDescriptionAr] = useState('');
  const [displayOrder, setDisplayOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);

  const { data: categories } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: Category[] }>('/admin/categories', {
        isAdmin: true,
      });
      return res.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = { nameAr, nameEn, slug, descriptionAr, displayOrder, isActive };
      if (editing) {
        return apiRequest(`/admin/categories/${editing._id}`, {
          method: 'PUT',
          isAdmin: true,
          body: JSON.stringify(payload),
        });
      }
      return apiRequest('/admin/categories', {
        method: 'POST',
        isAdmin: true,
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      showToast(editing ? 'تم تحديث القسم' : 'تم إضافة القسم');
      resetForm();
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'تعذر الحفظ', 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest(`/admin/categories/${id}`, { method: 'DELETE', isAdmin: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      showToast('تم حذف القسم');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'تعذر الحذف', 'error'),
  });

  const resetForm = () => {
    setEditing(null);
    setNameAr('');
    setNameEn('');
    setSlug('');
    setDescriptionAr('');
    setDisplayOrder(0);
    setIsActive(true);
  };

  const startEdit = (c: Category) => {
    setEditing(c);
    setNameAr(c.nameAr);
    setNameEn(c.nameEn);
    setSlug(c.slug);
    setDescriptionAr(c.descriptionAr || '');
    setDisplayOrder(c.displayOrder);
    setIsActive(c.isActive);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#202B25]">إدارة الأقسام</h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-4 h-fit">
          <h2 className="text-base font-bold">{editing ? 'تعديل القسم' : 'إضافة قسم جديد'}</h2>
          <div className="space-y-3 text-sm">
            <div>
              <label className="block text-xs font-semibold mb-1">الاسم بالعربية *</label>
              <input
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">الاسم بالإنجليزية *</label>
              <input
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">الرابط (Slug) *</label>
              <input
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">الوصف</label>
              <textarea
                rows={3}
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg p-2.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">ترتيب العرض</label>
                <input
                  type="number"
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(parseInt(e.target.value || '0', 10))}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                نشط
              </label>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => saveMutation.mutate()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#145333] text-white font-semibold text-xs"
              >
                <Plus className="w-4 h-4" />
                <span>{editing ? 'تحديث' : 'إضافة'}</span>
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 rounded-lg border border-[#E3E9E4] text-xs"
                >
                  إلغاء
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E3E9E4] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-right">
            <thead className="bg-[#F5F7F5] text-xs text-[#758078] border-b border-[#E3E9E4]">
              <tr>
                <th className="p-3">القسم</th>
                <th className="p-3">المنتجات</th>
                <th className="p-3">الترتيب</th>
                <th className="p-3">الحالة</th>
                <th className="p-3">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E9E4]">
              {categories?.map((c) => (
                <tr key={c._id}>
                  <td className="p-3">
                    <div className="font-semibold">{c.nameAr}</div>
                    <div className="text-xs text-[#758078] ltr-num">{c.nameEn}</div>
                  </td>
                  <td className="p-3 ltr-num">{c.productCount ?? 0}</td>
                  <td className="p-3 ltr-num">{c.displayOrder}</td>
                  <td className="p-3 text-xs">{c.isActive ? 'نشط' : 'معطل'}</td>
                  <td className="p-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(c)}
                      className="p-1.5 rounded hover:bg-[#EAF2ED] text-[#145333]"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`هل تريد حذف قسم "${c.nameAr}"؟`)) {
                          deleteMutation.mutate(c._id);
                        }
                      }}
                      className="p-1.5 rounded hover:bg-red-50 text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
