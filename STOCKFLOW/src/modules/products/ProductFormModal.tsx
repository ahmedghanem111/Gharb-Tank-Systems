import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '../../components/ui/Button';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { Product } from '../../types/domain';

const productSchema = z.object({
  name: z.string().min(2, 'Product name is required'),
  nameAr: z.string().min(2, 'Arabic name is required'),
  sku: z.string().min(3, 'SKU must be at least 3 characters'),
  barcode: z.string().min(6, 'Barcode must be at least 6 characters'),
  categoryId: z.string().min(1, 'Select a category'),
  brandId: z.string().min(1, 'Select a brand'),
  description: z.string(),
  baseUnit: z.string().min(1, 'Base unit is required'),
  baseUnitAr: z.string().min(1, 'Arabic unit is required'),
  purchasePrice: z.coerce.number().min(0),
  sellingPrice: z.coerce.number().min(0),
  minStockLevel: z.coerce.number().int().min(0),
  maxStockLevel: z.coerce.number().int().min(1),
  reorderPoint: z.coerce.number().int().min(0),
  preferredSupplierId: z.string().min(1, 'Select a supplier'),
  status: z.enum(['active', 'draft', 'archived']),
  trackingType: z.enum(['none', 'batch', 'serial', 'expiry']),
  additionalUnits: z.array(
    z.object({
      unitName: z.string().min(1),
      unitNameAr: z.string().min(1),
      conversionFactor: z.coerce.number().min(1),
    })
  ),
  variants: z.array(
    z.object({
      id: z.string(),
      name: z.string().min(1),
      sku: z.string().min(2),
      barcode: z.string().min(4),
      purchasePrice: z.coerce.number().min(0),
      sellingPrice: z.coerce.number().min(0),
    })
  ),
});

type ProductFormValues = z.infer<typeof productSchema>;

interface ProductFormModalProps {
  open: boolean;
  onClose: () => void;
  editingProduct: Product | null;
}

export function ProductFormModal({ open, onClose, editingProduct }: ProductFormModalProps) {
  const { t, locale } = useT();
  const { categories, brands, suppliers, products, createProduct, updateProduct } =
    useInventoryStore();
  const currentUser = useAuthStore((s) => s.getCurrentUser());
  const addToast = useUiStore((s) => s.addToast);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema) as never,
    defaultValues: {
      name: '',
      nameAr: '',
      sku: '',
      barcode: '',
      categoryId: categories[0]?.id ?? '',
      brandId: brands[0]?.id ?? '',
      description: '',
      baseUnit: 'Unit',
      baseUnitAr: 'وحدة',
      purchasePrice: 0,
      sellingPrice: 0,
      minStockLevel: 10,
      maxStockLevel: 100,
      reorderPoint: 15,
      preferredSupplierId: suppliers[0]?.id ?? '',
      status: 'active',
      trackingType: 'none',
      additionalUnits: [],
      variants: [],
    },
  });

  const unitArray = useFieldArray({ control, name: 'additionalUnits' });
  const variantArray = useFieldArray({ control, name: 'variants' });

  useEffect(() => {
    if (!open) return;
    if (editingProduct) {
      reset({
        name: editingProduct.name,
        nameAr: editingProduct.nameAr,
        sku: editingProduct.sku,
        barcode: editingProduct.barcode,
        categoryId: editingProduct.categoryId,
        brandId: editingProduct.brandId,
        description: editingProduct.description,
        baseUnit: editingProduct.baseUnit,
        baseUnitAr: editingProduct.baseUnitAr,
        purchasePrice: editingProduct.purchasePrice,
        sellingPrice: editingProduct.sellingPrice,
        minStockLevel: editingProduct.minStockLevel,
        maxStockLevel: editingProduct.maxStockLevel,
        reorderPoint: editingProduct.reorderPoint,
        preferredSupplierId: editingProduct.preferredSupplierId,
        status: editingProduct.status,
        trackingType: editingProduct.trackingType,
        additionalUnits: editingProduct.additionalUnits.map((u) => ({
          unitName: u.unitName,
          unitNameAr: u.unitNameAr,
          conversionFactor: u.conversionFactor,
        })),
        variants: editingProduct.variants.map((v) => ({
          id: v.id,
          name: v.name,
          sku: v.sku,
          barcode: v.barcode,
          purchasePrice: v.purchasePrice,
          sellingPrice: v.sellingPrice,
        })),
      });
    } else {
      reset({
        name: '',
        nameAr: '',
        sku: '',
        barcode: `628${Math.floor(1000000000 + Math.random() * 8999999999)}`,
        categoryId: categories[0]?.id ?? '',
        brandId: brands[0]?.id ?? '',
        description: '',
        baseUnit: 'Unit',
        baseUnitAr: 'وحدة',
        purchasePrice: 0,
        sellingPrice: 0,
        minStockLevel: 10,
        maxStockLevel: 100,
        reorderPoint: 15,
        preferredSupplierId: suppliers[0]?.id ?? '',
        status: 'active',
        trackingType: 'none',
        additionalUnits: [],
        variants: [],
      });
    }
  }, [open, editingProduct, reset, categories, brands, suppliers]);

  const generateBarcode = () => {
    const code = `628${Math.floor(1000000000 + Math.random() * 8999999999)}`;
    setValue('barcode', code, { shouldValidate: true });
  };

  const onSubmit = (values: ProductFormValues) => {
    const skuConflict = products.some(
      (p) =>
        p.sku.trim().toLowerCase() === values.sku.trim().toLowerCase() &&
        p.id !== editingProduct?.id
    );
    if (skuConflict) {
      setError('sku', { message: 'SKU must be unique across the catalog.' });
      return;
    }

    const mappedVariants = values.variants.map((v) => ({
      ...v,
      attributes: { Variant: v.name },
    }));

    if (editingProduct) {
      updateProduct(
        editingProduct.id,
        {
          ...values,
          variants: mappedVariants,
        },
        currentUser.fullName
      );
      addToast({ type: 'success', title: 'Product updated', description: `${values.sku} saved.` });
    } else {
      createProduct(
        {
          ...values,
          variants: mappedVariants,
        },
        currentUser.fullName
      );
      addToast({ type: 'success', title: 'Product created', description: `${values.sku} added to catalog.` });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingProduct ? t.products.editProduct : t.products.createProduct}
      subtitle={t.products.formSubtitle}
      size="xl"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button onClick={handleSubmit(onSubmit)}>{t.common.save}</Button>
        </>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <Field label={`${t.products.productName} (EN)`} required error={errors.name?.message}>
            <input {...register('name')} className={inputClass} placeholder="e.g. Siemens PLC S7-1500" />
          </Field>
          <Field label={`${t.products.productName} (AR)`} required error={errors.nameAr?.message}>
            <input {...register('nameAr')} className={inputClass} dir="rtl" placeholder="الاسم بالعربية" />
          </Field>

          <Field label={t.products.sku} required error={errors.sku?.message}>
            <input {...register('sku')} className={`${inputClass} font-mono uppercase`} placeholder="ELC-SIE-1513" />
          </Field>

          <Field label={t.products.barcode} required error={errors.barcode?.message}>
            <div className="flex gap-1.5">
              <input {...register('barcode')} className={`${inputClass} font-mono`} />
              <Button type="button" variant="outline" onClick={generateBarcode} icon={<RefreshCw className="w-3.5 h-3.5" />}>
                {t.products.generateBarcode}
              </Button>
            </div>
          </Field>

          <Field label={t.products.category} required error={errors.categoryId?.message}>
            <Controller
              control={control}
              name="categoryId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onChange={field.onChange}
                  error={Boolean(errors.categoryId)}
                  options={categories.map((c) => ({
                    value: c.id,
                    label: locale === 'ar' ? c.nameAr : c.name,
                    sublabel: c.code,
                  }))}
                />
              )}
            />
          </Field>

          <Field label={t.products.brand} required error={errors.brandId?.message}>
            <Controller
              control={control}
              name="brandId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onChange={field.onChange}
                  error={Boolean(errors.brandId)}
                  options={brands.map((b) => ({
                    value: b.id,
                    label: locale === 'ar' ? b.nameAr : b.name,
                    sublabel: b.code,
                  }))}
                />
              )}
            />
          </Field>

          <Field label={t.products.preferredSupplier} required error={errors.preferredSupplierId?.message}>
            <Controller
              control={control}
              name="preferredSupplierId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onChange={field.onChange}
                  error={Boolean(errors.preferredSupplierId)}
                  options={suppliers.map((s) => ({
                    value: s.id,
                    label: locale === 'ar' ? s.nameAr : s.name,
                    sublabel: s.code,
                  }))}
                />
              )}
            />
          </Field>

          <div className="grid grid-cols-2 gap-2.5">
            <Field label={t.products.trackingType}>
              <Controller
                control={control}
                name="trackingType"
                render={({ field }) => (
                  <Select
                    searchable={false}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'none', label: t.enums.tracking.none },
                      { value: 'batch', label: t.enums.tracking.batch },
                      { value: 'serial', label: t.enums.tracking.serial },
                      { value: 'expiry', label: t.enums.tracking.expiry },
                    ]}
                  />
                )}
              />
            </Field>
            <Field label={t.common.status}>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select
                    searchable={false}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'active', label: t.common.active },
                      { value: 'draft', label: t.common.draft },
                      { value: 'archived', label: t.common.archived },
                    ]}
                  />
                )}
              />
            </Field>
          </div>
        </div>

        {/* Units & Pricing */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 pt-3 border-t border-slate-200">
          <Field label={`${t.products.baseUnit} (EN)`} required error={errors.baseUnit?.message}>
            <input {...register('baseUnit')} className={inputClass} />
          </Field>
          <Field label={`${t.products.baseUnit} (AR)`} required error={errors.baseUnitAr?.message}>
            <input {...register('baseUnitAr')} className={inputClass} dir="rtl" />
          </Field>
          <Field label={t.products.purchasePrice} required error={errors.purchasePrice?.message}>
            <input type="number" step="0.01" {...register('purchasePrice')} className={inputClass} />
          </Field>
          <Field label={t.products.sellingPrice} required error={errors.sellingPrice?.message}>
            <input type="number" step="0.01" {...register('sellingPrice')} className={inputClass} />
          </Field>
        </div>

        {/* Stock Thresholds */}
        <div className="grid grid-cols-3 gap-3.5">
          <Field label={t.products.minStock} error={errors.minStockLevel?.message}>
            <input type="number" {...register('minStockLevel')} className={inputClass} />
          </Field>
          <Field label={t.products.reorderPoint} error={errors.reorderPoint?.message}>
            <input type="number" {...register('reorderPoint')} className={inputClass} />
          </Field>
          <Field label={t.products.maxStock} error={errors.maxStockLevel?.message}>
            <input type="number" {...register('maxStockLevel')} className={inputClass} />
          </Field>
        </div>

        <Field label={t.common.description}>
          <textarea {...register('description')} rows={2} className={inputClass} />
        </Field>

        {/* Additional Unit Conversion Rules */}
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#142A43]">{t.products.unitConversions}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              icon={<Plus className="w-3 h-3" />}
              onClick={() => unitArray.append({ unitName: 'Box', unitNameAr: 'كرتون', conversionFactor: 10 })}
            >
              {t.products.addUnit}
            </Button>
          </div>
          {unitArray.fields.map((field, idx) => (
            <div key={field.id} className="grid grid-cols-12 gap-2 items-center">
              <input
                {...register(`additionalUnits.${idx}.unitName`)}
                placeholder="Unit (e.g. Box)"
                className={`${inputClass} col-span-4`}
              />
              <input
                {...register(`additionalUnits.${idx}.unitNameAr`)}
                placeholder="الوحدة"
                dir="rtl"
                className={`${inputClass} col-span-4`}
              />
              <input
                type="number"
                {...register(`additionalUnits.${idx}.conversionFactor`)}
                placeholder="Factor"
                className={`${inputClass} col-span-3`}
              />
              <button
                type="button"
                onClick={() => unitArray.remove(idx)}
                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded col-span-1 justify-self-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {/* Product Variants */}
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#142A43]">{t.products.variants}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              icon={<Plus className="w-3 h-3" />}
              onClick={() =>
                variantArray.append({
                  id: `var-${Date.now()}`,
                  name: 'Standard Variant',
                  sku: `VAR-${Math.floor(100 + Math.random() * 900)}`,
                  barcode: `628${Math.floor(100000000 + Math.random() * 899999999)}`,
                  purchasePrice: 0,
                  sellingPrice: 0,
                })
              }
            >
              {t.products.addVariant}
            </Button>
          </div>
          {variantArray.fields.map((field, idx) => (
            <div key={field.id} className="grid grid-cols-12 gap-2 items-center">
              <input
                {...register(`variants.${idx}.name`)}
                placeholder="Variant name"
                className={`${inputClass} col-span-3`}
              />
              <input
                {...register(`variants.${idx}.sku`)}
                placeholder="Variant SKU"
                className={`${inputClass} font-mono col-span-3`}
              />
              <input
                {...register(`variants.${idx}.barcode`)}
                placeholder="Barcode"
                className={`${inputClass} font-mono col-span-3`}
              />
              <input
                type="number"
                {...register(`variants.${idx}.sellingPrice`)}
                placeholder="Price"
                className={`${inputClass} col-span-2`}
              />
              <button
                type="button"
                onClick={() => variantArray.remove(idx)}
                className="p-1.5 text-rose-500 hover:bg-rose-50 rounded col-span-1 justify-self-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </form>
    </Modal>
  );
}
