import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Edit, MapPin, Plus, Warehouse as WarehouseIcon } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { formatCurrency, formatNumber } from '../../i18n/formatters';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { Warehouse } from '../../types/domain';

const warehouseSchema = z.object({
  code: z.string().min(3, 'Warehouse code is required'),
  name: z.string().min(2, 'Warehouse name is required'),
  nameAr: z.string().min(2, 'Arabic name is required'),
  branchName: z.string().min(2),
  address: z.string().min(3),
  managerName: z.string().min(2),
  phone: z.string().min(5),
  email: z.string().email(),
  status: z.enum(['active', 'maintenance', 'inactive']),
  capacityUnits: z.coerce.number().int().min(100),
  description: z.string(),
});

type WarehouseForm = z.infer<typeof warehouseSchema>;

export function WarehousesPage() {
  const { t, locale } = useT();
  const { warehouses, locations, stockBalances, settings, createWarehouse, updateWarehouse } =
    useInventoryStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const canAccessWarehouse = useAuthStore((s) => s.canAccessWarehouse);
  const currentUser = useAuthStore((s) => s.getCurrentUser());
  const addToast = useUiStore((s) => s.addToast);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<Warehouse | null>(null);

  const form = useForm<WarehouseForm>({
    resolver: zodResolver(warehouseSchema) as never,
    defaultValues: {
      code: '',
      name: '',
      nameAr: '',
      branchName: '',
      address: '',
      managerName: '',
      phone: '',
      email: '',
      status: 'active',
      capacityUnits: 5000,
      description: '',
    },
  });

  const openModal = (wh: Warehouse | null) => {
    setEditingWh(wh);
    if (wh) {
      form.reset(wh);
    } else {
      form.reset({
        code: `WH-NEW-0${warehouses.length + 1}`,
        name: '',
        nameAr: '',
        branchName: 'Central Region',
        address: '',
        managerName: '',
        phone: '+966 11 ',
        email: 'warehouse@stockflow.io',
        status: 'active',
        capacityUnits: 8000,
        description: '',
      });
    }
    setModalOpen(true);
  };

  const onSubmit = (values: WarehouseForm) => {
    if (editingWh) {
      updateWarehouse(editingWh.id, values, currentUser.fullName);
      addToast({ type: 'success', title: 'Warehouse updated' });
    } else {
      createWarehouse(values, currentUser.fullName);
      addToast({ type: 'success', title: 'Warehouse created' });
    }
    setModalOpen(false);
  };

  const scopedWarehouses = warehouses.filter((w) => canAccessWarehouse(w.id));

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.warehouses.title}
        subtitle={t.warehouses.subtitle}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.warehouses }]}
        actions={
          hasPermission('warehouses.manage') && (
            <Button icon={<Plus className="w-3.5 h-3.5" />} onClick={() => openModal(null)}>
              {t.warehouses.newWarehouse}
            </Button>
          )
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {scopedWarehouses.map((wh) => {
          const whLocations = locations.filter((l) => l.warehouseId === wh.id);
          const whBalances = stockBalances.filter((b) => b.warehouseId === wh.id);
          const totalUnits = whBalances.reduce((s, b) => s + b.onHandQty, 0);
          const totalValue = whBalances.reduce((s, b) => s + b.onHandQty * b.unitCost, 0);
          const occupancyPct = Math.min(100, Math.round((totalUnits / wh.capacityUnits) * 100));

          return (
            <Card key={wh.id} className="flex flex-col justify-between hover:border-[#65B9E8] transition-colors">
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-md bg-[#142A43] text-[#65B9E8] flex items-center justify-center shrink-0">
                      <WarehouseIcon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-semibold text-[#1F4263]">
                        {wh.code} · {wh.branchName}
                      </div>
                      <h3 className="text-sm font-semibold text-[#142A43] truncate">
                        {locale === 'ar' ? wh.nameAr : wh.name}
                      </h3>
                    </div>
                  </div>
                  <Badge
                    tone={
                      wh.status === 'active'
                        ? 'success'
                        : wh.status === 'maintenance'
                        ? 'warning'
                        : 'neutral'
                    }
                  >
                    {t.common[wh.status]}
                  </Badge>
                </div>

                <p className="text-xs text-slate-500 line-clamp-2 mb-4">{wh.description}</p>

                <div className="grid grid-cols-3 gap-2 py-2.5 px-3 rounded-md bg-slate-50 border border-slate-100 text-xs mb-4">
                  <div>
                    <div className="text-[10px] text-slate-400">{t.warehouses.stockValue}</div>
                    <div className="font-semibold text-[#142A43] tabular-nums">
                      {formatCurrency(totalValue, settings.currency, locale)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{t.warehouses.onHandUnits}</div>
                    <div className="font-semibold text-[#142A43] tabular-nums">
                      {formatNumber(totalUnits, locale)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">{t.warehouses.locations}</div>
                    <div className="font-semibold text-[#142A43] tabular-nums">{whLocations.length}</div>
                  </div>
                </div>

                {/* Capacity bar */}
                <div className="space-y-1 mb-4">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-500">{t.warehouses.occupancy}</span>
                    <span className="font-medium text-[#142A43] tabular-nums">
                      {occupancyPct}% ({formatNumber(wh.capacityUnits, locale)} {t.common.units})
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-[#1F4263] rounded-full"
                      style={{ width: `${occupancyPct}%` }}
                    />
                  </div>
                </div>

                <div className="text-[11px] text-slate-500 space-y-1">
                  <div>
                    <span className="text-slate-400">{t.warehouses.manager}:</span>{' '}
                    <span className="text-slate-700 font-medium">{wh.managerName}</span>
                  </div>
                  <div className="flex items-start gap-1">
                    <MapPin className="w-3 h-3 text-slate-400 mt-0.5 shrink-0" />
                    <span className="truncate">{wh.address}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 mt-4 border-t border-slate-200 flex items-center justify-between gap-2">
                {hasPermission('warehouses.manage') ? (
                  <Button
                    variant="ghost"
                    size="xs"
                    icon={<Edit className="w-3.5 h-3.5" />}
                    onClick={() => openModal(wh)}
                  >
                    {t.common.edit}
                  </Button>
                ) : (
                  <span />
                )}
                <Link to={`/warehouses/${wh.id}`}>
                  <Button variant="outline" size="xs" icon={<ArrowRight className="w-3.5 h-3.5" />}>
                    {t.warehouses.locations}
                  </Button>
                </Link>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingWh ? t.warehouses.editWarehouse : t.warehouses.newWarehouse}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button onClick={form.handleSubmit(onSubmit)}>{t.common.save}</Button>
          </>
        }
      >
        <form className="space-y-3.5" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t.warehouses.code} required error={form.formState.errors.code?.message}>
              <input {...form.register('code')} className={`${inputClass} font-mono uppercase`} />
            </Field>
            <Field label={t.warehouses.branch} required error={form.formState.errors.branchName?.message}>
              <input {...form.register('branchName')} className={inputClass} />
            </Field>
            <Field label={t.common.status}>
              <Controller
                control={form.control}
                name="status"
                render={({ field }) => (
                  <Select
                    searchable={false}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'active', label: t.common.active },
                      { value: 'maintenance', label: t.common.maintenance },
                      { value: 'inactive', label: t.common.inactive },
                    ]}
                  />
                )}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.common.nameEn} required error={form.formState.errors.name?.message}>
              <input {...form.register('name')} className={inputClass} />
            </Field>
            <Field label={t.common.nameAr} required error={form.formState.errors.nameAr?.message}>
              <input {...form.register('nameAr')} dir="rtl" className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t.warehouses.manager} required error={form.formState.errors.managerName?.message}>
              <input {...form.register('managerName')} className={inputClass} />
            </Field>
            <Field label={t.common.phone} required error={form.formState.errors.phone?.message}>
              <input {...form.register('phone')} className={inputClass} />
            </Field>
            <Field label={t.common.email} required error={form.formState.errors.email?.message}>
              <input {...form.register('email')} className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Field label={t.common.address} required error={form.formState.errors.address?.message}>
                <input {...form.register('address')} className={inputClass} />
              </Field>
            </div>
            <Field label={t.warehouses.capacity} required error={form.formState.errors.capacityUnits?.message}>
              <input type="number" {...form.register('capacityUnits')} className={inputClass} />
            </Field>
          </div>
          <Field label={t.common.description}>
            <textarea {...form.register('description')} rows={2} className={inputClass} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
