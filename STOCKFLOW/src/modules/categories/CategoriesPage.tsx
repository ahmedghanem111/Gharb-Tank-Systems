import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { Edit, FolderTree, Plus, Tag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { Brand, Category } from '../../types/domain';

const categorySchema = z.object({
  name: z.string().min(2, 'Name is required'),
  nameAr: z.string().min(2, 'Arabic name is required'),
  code: z.string().min(2, 'Code is required'),
  parentId: z.string(),
  description: z.string(),
  status: z.enum(['active', 'inactive']),
});

const brandSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  nameAr: z.string().min(2, 'Arabic name is required'),
  code: z.string().min(2, 'Code is required'),
  country: z.string().min(2, 'Country is required'),
  status: z.enum(['active', 'inactive']),
});

type CategoryForm = z.infer<typeof categorySchema>;
type BrandForm = z.infer<typeof brandSchema>;

export function CategoriesPage() {
  const { t, locale } = useT();
  const {
    categories,
    brands,
    products,
    createCategory,
    updateCategory,
    createBrand,
    updateBrand,
  } = useInventoryStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const currentUser = useAuthStore((s) => s.getCurrentUser());
  const addToast = useUiStore((s) => s.addToast);

  const [tab, setTab] = useState<'categories' | 'brands'>('categories');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [brandModalOpen, setBrandModalOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState<Brand | null>(null);

  const catForm = useForm<CategoryForm>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: '', nameAr: '', code: '', parentId: '', description: '', status: 'active' },
  });

  const brandForm = useForm<BrandForm>({
    resolver: zodResolver(brandSchema),
    defaultValues: { name: '', nameAr: '', code: '', country: '', status: 'active' },
  });

  const filteredCategories = useMemo(
    () => categories.filter((c) => statusFilter === 'all' || c.status === statusFilter),
    [categories, statusFilter]
  );

  const filteredBrands = useMemo(
    () => brands.filter((b) => statusFilter === 'all' || b.status === statusFilter),
    [brands, statusFilter]
  );

  const openCatModal = (cat: Category | null) => {
    setEditingCat(cat);
    if (cat) {
      catForm.reset({
        name: cat.name,
        nameAr: cat.nameAr,
        code: cat.code,
        parentId: cat.parentId ?? '',
        description: cat.description,
        status: cat.status,
      });
    } else {
      catForm.reset({
        name: '',
        nameAr: '',
        code: `CAT-${Math.floor(100 + Math.random() * 900)}`,
        parentId: '',
        description: '',
        status: 'active',
      });
    }
    setCatModalOpen(true);
  };

  const openBrandModal = (brand: Brand | null) => {
    setEditingBrand(brand);
    if (brand) {
      brandForm.reset(brand);
    } else {
      brandForm.reset({ name: '', nameAr: '', code: '', country: '', status: 'active' });
    }
    setBrandModalOpen(true);
  };

  const submitCategory = (values: CategoryForm) => {
    const payload = { ...values, parentId: values.parentId || null };
    if (editingCat) {
      updateCategory(editingCat.id, payload, currentUser.fullName);
      addToast({ type: 'success', title: 'Category updated' });
    } else {
      createCategory(payload, currentUser.fullName);
      addToast({ type: 'success', title: 'Category created' });
    }
    setCatModalOpen(false);
  };

  const submitBrand = (values: BrandForm) => {
    if (editingBrand) {
      updateBrand(editingBrand.id, values, currentUser.fullName);
      addToast({ type: 'success', title: 'Brand updated' });
    } else {
      createBrand(values, currentUser.fullName);
      addToast({ type: 'success', title: 'Brand created' });
    }
    setBrandModalOpen(false);
  };

  const catColumns: ColumnDef<Category, unknown>[] = [
    {
      accessorKey: 'code',
      header: t.common.code,
      cell: ({ row }) => <span className="font-mono font-semibold text-[#142A43]">{row.original.code}</span>,
    },
    {
      accessorKey: 'name',
      header: t.categories.categoryName,
      cell: ({ row }) => {
        const parent = row.original.parentId
          ? categories.find((c) => c.id === row.original.parentId)
          : null;
        return (
          <div>
            <div className="font-medium text-[#142A43]">
              {parent ? <span className="text-slate-400 me-1.5">↳</span> : null}
              {locale === 'ar' ? row.original.nameAr : row.original.name}
            </div>
            {parent && (
              <div className="text-[11px] text-slate-400">
                {t.categories.parentPrefix} {locale === 'ar' ? parent.nameAr : parent.name}
              </div>
            )}
          </div>
        );
      },
    },
    {
      id: 'productCount',
      header: t.categories.linkedProducts,
      accessorFn: (row) => products.filter((p) => p.categoryId === row.id).length,
      cell: ({ row }) => {
        const count = products.filter((p) => p.categoryId === row.original.id).length;
        return <Badge tone="navy">{count} {t.common.skus}</Badge>;
      },
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge tone={row.original.status === 'active' ? 'success' : 'neutral'}>
          {t.common[row.original.status]}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: t.common.actions,
      enableSorting: false,
      cell: ({ row }) =>
        hasPermission('categories.manage') ? (
          <button
            type="button"
            onClick={() => openCatModal(row.original)}
            className="p-1.5 rounded text-slate-500 hover:text-[#142A43] hover:bg-slate-100 cursor-pointer"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
        ) : null,
    },
  ];

  const brandColumns: ColumnDef<Brand, unknown>[] = [
    {
      accessorKey: 'code',
      header: t.common.code,
      cell: ({ row }) => <span className="font-mono font-semibold text-[#142A43]">{row.original.code}</span>,
    },
    {
      accessorKey: 'name',
      header: t.categories.brandName,
      cell: ({ row }) => (
        <span className="font-medium text-[#142A43]">
          {locale === 'ar' ? row.original.nameAr : row.original.name}
        </span>
      ),
    },
    { accessorKey: 'country', header: t.common.country },
    {
      id: 'productCount',
      header: t.categories.linkedProducts,
      accessorFn: (row) => products.filter((p) => p.brandId === row.id).length,
      cell: ({ row }) => {
        const count = products.filter((p) => p.brandId === row.original.id).length;
        return <Badge tone="navy">{count} {t.common.skus}</Badge>;
      },
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge tone={row.original.status === 'active' ? 'success' : 'neutral'}>
          {t.common[row.original.status]}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: t.common.actions,
      enableSorting: false,
      cell: ({ row }) =>
        hasPermission('categories.manage') ? (
          <button
            type="button"
            onClick={() => openBrandModal(row.original)}
            className="p-1.5 rounded text-slate-500 hover:text-[#142A43] hover:bg-slate-100 cursor-pointer"
          >
            <Edit className="w-3.5 h-3.5" />
          </button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.categories.title}
        subtitle={t.categories.subtitle}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.categories }]}
        actions={
          hasPermission('categories.manage') && (
            <Button
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => (tab === 'categories' ? openCatModal(null) : openBrandModal(null))}
            >
              {tab === 'categories' ? t.categories.newCategory : t.categories.newBrand}
            </Button>
          )
        }
      />

      {/* Tabs */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-200">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('categories')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === 'categories'
                ? 'border-[#142A43] text-[#142A43]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" />
            {t.categories.categoriesTab} ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('brands')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === 'brands'
                ? 'border-[#142A43] text-[#142A43]'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            <Tag className="w-3.5 h-3.5" />
            {t.categories.brandsTab} ({brands.length})
          </button>
        </div>
      </div>

      {tab === 'categories' ? (
        <DataTable
          data={filteredCategories}
          columns={catColumns}
          searchPlaceholder={t.categories.searchPlaceholder}
          toolbarExtra={
            <Select
              className="w-36"
              searchable={false}
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as typeof statusFilter)}
              options={[
                { value: 'all', label: `${t.common.all} (${t.common.status})` },
                { value: 'active', label: t.common.active },
                { value: 'inactive', label: t.common.inactive },
              ]}
            />
          }
        />
      ) : (
        <DataTable
          data={filteredBrands}
          columns={brandColumns}
          searchPlaceholder={t.categories.searchPlaceholder}
          toolbarExtra={
            <Select
              className="w-36"
              searchable={false}
              value={statusFilter}
              onChange={(val) => setStatusFilter(val as typeof statusFilter)}
              options={[
                { value: 'all', label: `${t.common.all} (${t.common.status})` },
                { value: 'active', label: t.common.active },
                { value: 'inactive', label: t.common.inactive },
              ]}
            />
          }
        />
      )}

      {/* Category Modal */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCat ? t.categories.editCategory : t.categories.newCategory}
        footer={
          <>
            <Button variant="outline" onClick={() => setCatModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button onClick={catForm.handleSubmit(submitCategory)}>{t.common.save}</Button>
          </>
        }
      >
        <form className="space-y-3.5" onSubmit={catForm.handleSubmit(submitCategory)}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.nameEn} required error={catForm.formState.errors.name?.message}>
              <input {...catForm.register('name')} className={inputClass} />
            </Field>
            <Field label={t.common.nameAr} required error={catForm.formState.errors.nameAr?.message}>
              <input {...catForm.register('nameAr')} dir="rtl" className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.code} required error={catForm.formState.errors.code?.message}>
              <input {...catForm.register('code')} className={`${inputClass} font-mono uppercase`} />
            </Field>
            <Field label={t.categories.parentCategory}>
              <Controller
                control={catForm.control}
                name="parentId"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: '', label: t.categories.rootCategory },
                      ...categories
                        .filter((c) => c.id !== editingCat?.id && c.parentId === null)
                        .map((c) => ({
                          value: c.id,
                          label: locale === 'ar' ? c.nameAr : c.name,
                        })),
                    ]}
                  />
                )}
              />
            </Field>
          </div>
          <Field label={t.common.description}>
            <textarea {...catForm.register('description')} rows={2} className={inputClass} />
          </Field>
          <Field label={t.common.status}>
            <Controller
              control={catForm.control}
              name="status"
              render={({ field }) => (
                <Select
                  searchable={false}
                  value={field.value}
                  onChange={field.onChange}
                  options={[
                    { value: 'active', label: t.common.active },
                    { value: 'inactive', label: t.common.inactive },
                  ]}
                />
              )}
            />
          </Field>
        </form>
      </Modal>

      {/* Brand Modal */}
      <Modal
        open={brandModalOpen}
        onClose={() => setBrandModalOpen(false)}
        title={editingBrand ? t.categories.editBrand : t.categories.newBrand}
        footer={
          <>
            <Button variant="outline" onClick={() => setBrandModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button onClick={brandForm.handleSubmit(submitBrand)}>{t.common.save}</Button>
          </>
        }
      >
        <form className="space-y-3.5" onSubmit={brandForm.handleSubmit(submitBrand)}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.common.nameEn} required error={brandForm.formState.errors.name?.message}>
              <input {...brandForm.register('name')} className={inputClass} />
            </Field>
            <Field label={t.common.nameAr} required error={brandForm.formState.errors.nameAr?.message}>
              <input {...brandForm.register('nameAr')} dir="rtl" className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label={t.common.code} required error={brandForm.formState.errors.code?.message}>
              <input {...brandForm.register('code')} className={`${inputClass} font-mono uppercase`} />
            </Field>
            <Field label={t.common.country} required error={brandForm.formState.errors.country?.message}>
              <input {...brandForm.register('country')} className={inputClass} />
            </Field>
            <Field label={t.common.status}>
              <Controller
                control={brandForm.control}
                name="status"
                render={({ field }) => (
                  <Select
                    searchable={false}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'active', label: t.common.active },
                      { value: 'inactive', label: t.common.inactive },
                    ]}
                  />
                )}
              />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
