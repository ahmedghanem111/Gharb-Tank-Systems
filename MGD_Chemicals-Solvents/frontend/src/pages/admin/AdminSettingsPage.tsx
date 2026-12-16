import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Save, Trash2, Upload } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { AdminUserRecord, WebsiteSettings } from '../../types';
import { useToast } from '../../context/ToastContext';
import { CustomSelect } from '../../components/ui/CustomSelect';

type SettingsTab = 'visibility' | 'homepage' | 'pages' | 'general' | 'users' | 'audit';

const defaultPagesVis = {
  about: true,
  faq: true,
  contact: true,
  privacyPolicy: true,
  terms: true,
  floatingWhatsapp: true,
  searchBar: true,
};

const defaultSectionsVis = {
  hero: true,
  categories: true,
  featuredProducts: true,
  whyChooseUs: true,
  about: true,
  cta: true,
};

export const AdminSettingsPage: React.FC = () => {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [tab, setTab] = useState<SettingsTab>('visibility');
  const [form, setForm] = useState<Partial<WebsiteSettings>>({});

  // New user state
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<AdminUserRecord['role']>('sales_manager');

  const { data: settings } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: WebsiteSettings }>('/admin/settings', {
        isAdmin: true,
      });
      return res.data;
    },
  });

  useEffect(() => {
    if (settings) {
      setForm({
        ...settings,
        pagesVisibility: { ...defaultPagesVis, ...settings.pagesVisibility },
        sectionsVisibility: { ...defaultSectionsVis, ...settings.sectionsVisibility },
        socialLinks: { ...settings.socialLinks },
        whyChooseUs: settings.whyChooseUs || [],
        faqItems: settings.faqItems || [],
      });
    }
  }, [settings]);

  const { data: users } = useQuery({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: AdminUserRecord[] }>('/admin/users', {
        isAdmin: true,
      });
      return res.data;
    },
    enabled: tab === 'users',
  });

  const { data: logs } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: async () => {
      const res = await apiRequest<{
        success: boolean;
        data: Array<{ _id: string; adminEmail: string; action: string; details?: string; createdAt: string }>;
      }>('/admin/audit-logs', { isAdmin: true });
      return res.data;
    },
    enabled: tab === 'audit',
  });

  const saveSettingsMutation = useMutation({
    mutationFn: async () =>
      apiRequest('/admin/settings', {
        method: 'PUT',
        isAdmin: true,
        body: JSON.stringify(form),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-settings'] });
      qc.invalidateQueries({ queryKey: ['public-settings'] });
      showToast('تم حفظ التغييرات وتحديث الموقع بنجاح');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'تعذر الحفظ', 'error'),
  });

  const createUserMutation = useMutation({
    mutationFn: async () =>
      apiRequest('/admin/users', {
        method: 'POST',
        isAdmin: true,
        body: JSON.stringify({ name: newName, email: newEmail, password: newPassword, role: newRole }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      showToast('تم إنشاء المستخدم الإداري');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'تعذر الإنشاء', 'error'),
  });

  const handleImageUpload = async (file: File, field: 'heroImage' | 'logoUrl') => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await apiRequest<{ success: boolean; data: { url: string } }>('/admin/upload/image', {
        method: 'POST',
        isAdmin: true,
        body: fd,
      });
      setForm((prev) => ({ ...prev, [field]: res.data.url }));
      showToast('تم رفع الصورة بنجاح (اضغط حفظ لتطبيقها)');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'فشل رفع الصورة', 'error');
    }
  };

  const togglePageVis = (key: keyof typeof defaultPagesVis) => {
    setForm((prev) => ({
      ...prev,
      pagesVisibility: {
        ...defaultPagesVis,
        ...prev.pagesVisibility,
        [key]: !(prev.pagesVisibility?.[key] ?? true),
      },
    }));
  };

  const toggleSectionVis = (key: keyof typeof defaultSectionsVis) => {
    setForm((prev) => ({
      ...prev,
      sectionsVisibility: {
        ...defaultSectionsVis,
        ...prev.sectionsVisibility,
        [key]: !(prev.sectionsVisibility?.[key] ?? true),
      },
    }));
  };

  const tabs: Array<{ id: SettingsTab; label: string }> = [
    { id: 'visibility', label: 'ظهور الصفحات والأقسام' },
    { id: 'homepage', label: 'محتوى الرئيسية والمزايا' },
    { id: 'pages', label: 'محتوى الصفحات والأسئلة' },
    { id: 'general', label: 'التواصل والسوشيال والسيو' },
    { id: 'users', label: 'المستخدمون والصلاحيات' },
    { id: 'audit', label: 'سجل التدقيق' },
  ];

  const SaveBar = () => (
    <div className="pt-4 border-t border-[#E3E9E4] flex justify-end">
      <button
        type="button"
        disabled={saveSettingsMutation.isPending}
        onClick={() => saveSettingsMutation.mutate()}
        className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white font-bold text-sm transition"
      >
        <Save className="w-4 h-4" />
        <span>{saveSettingsMutation.isPending ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
      </button>
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#202B25]">إدارة محتوى الموقع والإعدادات</h1>
          <p className="text-xs text-[#758078] mt-0.5">
            تحكم كامل في ظهور الصفحات وأقسام الصفحة الرئيسية والنصوص وبيانات التواصل
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold transition ${
              tab === t.id
                ? 'bg-[#145333] text-white'
                : 'bg-white border border-[#E3E9E4] text-[#202B25] hover:bg-[#EAF2ED]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Visibility Toggles */}
      {tab === 'visibility' && (
        <div className="bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Pages Visibility */}
            <div className="space-y-3">
              <h2 className="text-base font-bold text-[#202B25] border-b border-[#E3E9E4] pb-2">
                ظهور الصفحات وعناصر التنقل
              </h2>
              {[
                { key: 'about' as const, label: 'صفحة من نحن (About Us)' },
                { key: 'faq' as const, label: 'صفحة الأسئلة الشائعة (FAQ)' },
                { key: 'contact' as const, label: 'صفحة تواصل معنا (Contact)' },
                { key: 'privacyPolicy' as const, label: 'صفحة سياسة الخصوصية' },
                { key: 'terms' as const, label: 'صفحة الشروط والأحكام' },
                { key: 'searchBar' as const, label: 'شريط البحث في الهيدر' },
                { key: 'floatingWhatsapp' as const, label: 'أيقونة واتساب العائمة (أسفل اليسار)' },
              ].map((item) => {
                const checked = form.pagesVisibility?.[item.key] ?? true;
                return (
                  <label
                    key={item.key}
                    className="flex items-center justify-between p-3 rounded-lg bg-[#F5F7F5] border border-[#E3E9E4] cursor-pointer"
                  >
                    <span className="text-sm font-medium text-[#202B25]">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePageVis(item.key)}
                      className="w-4 h-4 accent-[#145333]"
                    />
                  </label>
                );
              })}
            </div>

            {/* Homepage Sections Visibility */}
            <div className="space-y-3">
              <h2 className="text-base font-bold text-[#202B25] border-b border-[#E3E9E4] pb-2">
                ظهور أقسام الصفحة الرئيسية
              </h2>
              {[
                { key: 'hero' as const, label: 'القسم الرئيسي (Hero Banner)' },
                { key: 'categories' as const, label: 'قسم أقسام المنتجات الرئيسية' },
                { key: 'featuredProducts' as const, label: 'قسم المنتجات المميزة' },
                { key: 'whyChooseUs' as const, label: 'قسم لماذا تختار MGD' },
                { key: 'about' as const, label: 'قسم نبذة عن الشركة' },
                { key: 'cta' as const, label: 'قسم الدعوة للتواصل (CTA)' },
              ].map((item) => {
                const checked = form.sectionsVisibility?.[item.key] ?? true;
                return (
                  <label
                    key={item.key}
                    className="flex items-center justify-between p-3 rounded-lg bg-[#F5F7F5] border border-[#E3E9E4] cursor-pointer"
                  >
                    <span className="text-sm font-medium text-[#202B25]">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSectionVis(item.key)}
                      className="w-4 h-4 accent-[#145333]"
                    />
                  </label>
                );
              })}
            </div>
          </div>
          <SaveBar />
        </div>
      )}

      {/* TAB 2: Homepage Content & Why Choose Us */}
      {tab === 'homepage' && (
        <div className="bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-6 text-sm">
          {/* Hero */}
          <div className="space-y-4 border-b border-[#E3E9E4] pb-6">
            <h2 className="text-base font-bold text-[#145333]">القسم الرئيسي (Hero)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">العنوان الرئيسي</label>
                <input
                  value={form.heroTitleAr || ''}
                  onChange={(e) => setForm({ ...form, heroTitleAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">النص التوضيحي</label>
                <textarea
                  rows={2}
                  value={form.heroSubtitleAr || ''}
                  onChange={(e) => setForm({ ...form, heroSubtitleAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg p-2.5"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">نص الزر الأساسي</label>
                <input
                  value={form.heroPrimaryCtaAr || ''}
                  onChange={(e) => setForm({ ...form, heroPrimaryCtaAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">نص الزر الثانوي</label>
                <input
                  value={form.heroSecondaryCtaAr || ''}
                  onChange={(e) => setForm({ ...form, heroSecondaryCtaAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#EAF2ED] text-[#145333] text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>تغيير صورة الخلفية (Hero)</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageUpload(f, 'heroImage');
                    }}
                  />
                </label>
                {form.heroImage && (
                  <span className="text-xs text-[#758078] ltr-num">{form.heroImage}</span>
                )}
              </div>
            </div>
          </div>

          {/* Section Headings */}
          <div className="space-y-4 border-b border-[#E3E9E4] pb-6">
            <h2 className="text-base font-bold text-[#145333]">عناوين أقسام الرئيسية</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">عنوان قسم التصنيفات</label>
                <input
                  value={form.categoriesTitleAr || ''}
                  onChange={(e) => setForm({ ...form, categoriesTitleAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">وصف قسم التصنيفات</label>
                <input
                  value={form.categoriesSubtitleAr || ''}
                  onChange={(e) => setForm({ ...form, categoriesSubtitleAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">عنوان المنتجات المميزة</label>
                <input
                  value={form.featuredTitleAr || ''}
                  onChange={(e) => setForm({ ...form, featuredTitleAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">وصف المنتجات المميزة</label>
                <input
                  value={form.featuredSubtitleAr || ''}
                  onChange={(e) => setForm({ ...form, featuredSubtitleAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
            </div>
          </div>

          {/* Why Choose Us Items */}
          <div className="space-y-4 border-b border-[#E3E9E4] pb-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#145333]">مزايا "لماذا تختار MGD؟"</h2>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    whyChooseUs: [
                      ...(form.whyChooseUs || []),
                      { titleAr: 'ميزة جديدة', descriptionAr: 'وصف الميزة', icon: 'ShieldCheck' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF2ED] text-[#145333] text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة ميزة</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">عنوان القسم</label>
                <input
                  value={form.whyChooseUsTitleAr || ''}
                  onChange={(e) => setForm({ ...form, whyChooseUsTitleAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">وصف القسم</label>
                <input
                  value={form.whyChooseUsSubtitleAr || ''}
                  onChange={(e) => setForm({ ...form, whyChooseUsSubtitleAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
            </div>

            <div className="space-y-3">
              {(form.whyChooseUs || []).map((item, idx) => (
                <div key={idx} className="p-4 rounded-lg bg-[#F5F7F5] border border-[#E3E9E4] grid grid-cols-1 sm:grid-cols-12 gap-3 items-start">
                  <div className="sm:col-span-3">
                    <label className="block text-[11px] text-[#758078] mb-1">الأيقونة</label>
                    <CustomSelect
                      size="sm"
                      value={item.icon}
                      onChange={(val) => {
                        const next = [...(form.whyChooseUs || [])];
                        next[idx] = { ...next[idx], icon: val };
                        setForm({ ...form, whyChooseUs: next });
                      }}
                      options={[
                        { value: 'ShieldCheck', label: 'درع الجودة' },
                        { value: 'PackageCheck', label: 'العبوات والتوريد' },
                        { value: 'MessageSquareCheck', label: 'سرعة التواصل' },
                        { value: 'FileText', label: 'المستندات الفنية' },
                      ]}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-[#758078] mb-1">العنوان</label>
                    <input
                      value={item.titleAr}
                      onChange={(e) => {
                        const next = [...(form.whyChooseUs || [])];
                        next[idx] = { ...next[idx], titleAr: e.target.value };
                        setForm({ ...form, whyChooseUs: next });
                      }}
                      className="w-full bg-white border border-[#E3E9E4] rounded-lg px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] text-[#758078] mb-1">الوصف</label>
                    <input
                      value={item.descriptionAr}
                      onChange={(e) => {
                        const next = [...(form.whyChooseUs || [])];
                        next[idx] = { ...next[idx], descriptionAr: e.target.value };
                        setForm({ ...form, whyChooseUs: next });
                      }}
                      className="w-full bg-white border border-[#E3E9E4] rounded-lg px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-1 pt-5 text-left">
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          whyChooseUs: (form.whyChooseUs || []).filter((_, i) => i !== idx),
                        })
                      }
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* CTA Section */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#145333]">قسم الدعوة للتواصل (CTA)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">العنوان</label>
                <input
                  value={form.ctaTitleAr || ''}
                  onChange={(e) => setForm({ ...form, ctaTitleAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">النص</label>
                <input
                  value={form.ctaSubtitleAr || ''}
                  onChange={(e) => setForm({ ...form, ctaSubtitleAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">نص الزر</label>
                <input
                  value={form.ctaButtonAr || ''}
                  onChange={(e) => setForm({ ...form, ctaButtonAr: e.target.value })}
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
            </div>
          </div>

          <SaveBar />
        </div>
      )}

      {/* TAB 3: Pages Content (About, FAQ, Privacy, Terms) */}
      {tab === 'pages' && (
        <div className="bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-6 text-sm">
          {/* About Us */}
          <div className="space-y-3 border-b border-[#E3E9E4] pb-6">
            <h2 className="text-base font-bold text-[#145333]">صفحة وقسم "من نحن"</h2>
            <div>
              <label className="block text-xs font-semibold mb-1">العنوان</label>
              <input
                value={form.aboutTitleAr || ''}
                onChange={(e) => setForm({ ...form, aboutTitleAr: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">المحتوى</label>
              <textarea
                rows={4}
                value={form.aboutDescriptionAr || ''}
                onChange={(e) => setForm({ ...form, aboutDescriptionAr: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg p-3"
              />
            </div>
          </div>

          {/* FAQ */}
          <div className="space-y-3 border-b border-[#E3E9E4] pb-6">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#145333]">الأسئلة الشائعة (FAQ)</h2>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    faqItems: [...(form.faqItems || []), { questionAr: '', answerAr: '' }],
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF2ED] text-[#145333] text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة سؤال</span>
              </button>
            </div>
            {(form.faqItems || []).map((faq, idx) => (
              <div key={idx} className="p-4 rounded-lg bg-[#F5F7F5] border border-[#E3E9E4] space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    value={faq.questionAr}
                    onChange={(e) => {
                      const next = [...(form.faqItems || [])];
                      next[idx] = { ...next[idx], questionAr: e.target.value };
                      setForm({ ...form, faqItems: next });
                    }}
                    placeholder="السؤال..."
                    className="flex-1 bg-white border border-[#E3E9E4] rounded-lg px-3 py-2 text-xs font-semibold"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        faqItems: (form.faqItems || []).filter((_, i) => i !== idx),
                      })
                    }
                    className="p-2 text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={faq.answerAr}
                  onChange={(e) => {
                    const next = [...(form.faqItems || [])];
                    next[idx] = { ...next[idx], answerAr: e.target.value };
                    setForm({ ...form, faqItems: next });
                  }}
                  placeholder="الإجابة..."
                  className="w-full bg-white border border-[#E3E9E4] rounded-lg p-2.5 text-xs"
                />
              </div>
            ))}
          </div>

          {/* Privacy & Terms */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold text-[#145333] mb-2">نص سياسة الخصوصية</label>
              <textarea
                rows={5}
                value={form.privacyPolicyAr || ''}
                onChange={(e) => setForm({ ...form, privacyPolicyAr: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg p-3 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#145333] mb-2">نص الشروط والأحكام</label>
              <textarea
                rows={5}
                value={form.termsAr || ''}
                onChange={(e) => setForm({ ...form, termsAr: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg p-3 text-xs"
              />
            </div>
          </div>

          <SaveBar />
        </div>
      )}

      {/* TAB 4: General, Contact, Social, SEO */}
      {tab === 'general' && (
        <div className="bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-5 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1">اسم الشركة (عربي)</label>
              <input
                value={form.companyNameAr || ''}
                onChange={(e) => setForm({ ...form, companyNameAr: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">اسم الشركة (إنجليزي)</label>
              <input
                value={form.companyNameEn || ''}
                onChange={(e) => setForm({ ...form, companyNameEn: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">رقم واتساب المبيعات (دولي بدون +)</label>
              <input
                value={form.whatsappNumber || ''}
                onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">رقم الهاتف</label>
              <input
                value={form.phone || ''}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">البريد الإلكتروني</label>
              <input
                value={form.email || ''}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">ساعات العمل</label>
              <input
                value={form.workingHoursAr || ''}
                onChange={(e) => setForm({ ...form, workingHoursAr: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">العنوان</label>
              <input
                value={form.addressAr || ''}
                onChange={(e) => setForm({ ...form, addressAr: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">رابط خرائط جوجل</label>
              <input
                value={form.googleMapsUrl || ''}
                onChange={(e) => setForm({ ...form, googleMapsUrl: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Facebook</label>
              <input
                value={form.socialLinks?.facebook || ''}
                onChange={(e) =>
                  setForm({ ...form, socialLinks: { ...form.socialLinks, facebook: e.target.value } })
                }
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">LinkedIn</label>
              <input
                value={form.socialLinks?.linkedin || ''}
                onChange={(e) =>
                  setForm({ ...form, socialLinks: { ...form.socialLinks, linkedin: e.target.value } })
                }
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1">وصف الفوتر (Footer)</label>
              <input
                value={form.footerDescriptionAr || ''}
                onChange={(e) => setForm({ ...form, footerDescriptionAr: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">عنوان SEO الافتراضي</label>
              <input
                value={form.seoDefaultTitle || ''}
                onChange={(e) => setForm({ ...form, seoDefaultTitle: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">وصف SEO الافتراضي</label>
              <input
                value={form.seoDefaultDescription || ''}
                onChange={(e) => setForm({ ...form, seoDefaultDescription: e.target.value })}
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <SaveBar />
        </div>
      )}

      {/* TAB 5: Admin Users */}
      {tab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-3 text-sm h-fit">
            <h2 className="font-bold">إضافة مستخدم إداري</h2>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="الاسم"
              className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
            />
            <input
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="البريد الإلكتروني"
              className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="كلمة المرور (8 أحرف فأكثر)"
              className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 ltr-num"
            />
            <CustomSelect
              value={newRole}
              onChange={(val) => setNewRole(val as AdminUserRecord['role'])}
              ariaLabel="دور المستخدم"
              options={[
                { value: 'admin', label: 'مدير (Admin)' },
                { value: 'product_manager', label: 'مدير منتجات (Product Manager)' },
                { value: 'sales_manager', label: 'مدير مبيعات (Sales Manager)' },
                { value: 'super_admin', label: 'مدير عام (Super Admin)' },
              ]}
            />
            <button
              type="button"
              onClick={() => createUserMutation.mutate()}
              className="w-full py-2.5 rounded-lg bg-[#145333] text-white font-bold text-xs"
            >
              إنشاء الحساب
            </button>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E3E9E4] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F5F7F5] text-xs text-[#758078] border-b border-[#E3E9E4]">
                <tr>
                  <th className="p-3">الاسم</th>
                  <th className="p-3">البريد</th>
                  <th className="p-3">الدور</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E9E4]">
                {users?.map((u) => (
                  <tr key={u._id}>
                    <td className="p-3 font-semibold">{u.name}</td>
                    <td className="p-3 ltr-num text-xs">{u.email}</td>
                    <td className="p-3 text-xs">{u.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: Audit Logs */}
      {tab === 'audit' && (
        <div className="bg-white border border-[#E3E9E4] rounded-xl overflow-x-auto">
          <table className="w-full text-xs text-right">
            <thead className="bg-[#F5F7F5] text-[#758078] border-b border-[#E3E9E4]">
              <tr>
                <th className="p-3">المسؤول</th>
                <th className="p-3">الإجراء</th>
                <th className="p-3">التفاصيل</th>
                <th className="p-3">التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3E9E4]">
              {logs?.map((l) => (
                <tr key={l._id}>
                  <td className="p-3 ltr-num">{l.adminEmail}</td>
                  <td className="p-3 font-semibold">{l.action}</td>
                  <td className="p-3">{l.details}</td>
                  <td className="p-3 ltr-num">{new Date(l.createdAt).toLocaleString('ar-EG')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
