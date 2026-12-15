import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { formatNumber } from '../../i18n/formatters';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { Supplier } from '../../types/domain';

const EMPTY_FORM = {
  code: '',
  name: '',
  nameAr: '',
  contactPerson: '',
  phone: '',
  email: '',
  address: '',
  taxId: '',
  leadTimeDays: 5,
  onTimeRate: 100,
  status: 'active' as 'active' | 'inactive',
  notes: '',
};

export function SuppliersPage() {
  const { t, locale } = useT();
  const { suppliers, products, createSupplier, updateSupplier } = useInventoryStore();
  const canManage = useAuthStore((s) => s.hasPermission('suppliers.manage'));
  const addToast = useUiStore((s) => s.addToast);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (sup: Supplier) => {
    setEditing(sup);
    setForm({
      code: sup.code,
      name: sup.name,
      nameAr: sup.nameAr,
      contactPerson: sup.contactPerson,
      phone: sup.phone,
      email: sup.email,
      address: sup.address,
      taxId: sup.taxId ?? '',
      leadTimeDays: sup.leadTimeDays,
      onTimeRate: sup.onTimeRate,
      status: sup.status,
      notes: sup.notes ?? '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await updateSupplier(editing.id, form);
        addToast({ type: 'success', title: t.common.save });
      } else {
        await createSupplier(form);
        addToast({ type: 'success', title: t.common.add });
      }
      setModalOpen(false);
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Save failed',
      });
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnDef<Supplier, unknown>[] = [
    {
      accessorKey: 'code',
      header: t.common.code,
      cell: ({ row }) => (
        <span className="font-mono font-semibold text-[#142A43]">{row.original.code}</span>
      ),
    },
    {
      accessorKey: 'name',
      header: t.suppliers.supplierCol,
      cell: ({ row }) => (
        <div>
          <div className="font-medium text-[#142A43]">
            {locale === 'ar' ? row.original.nameAr : row.original.name}
          </div>
          <div className="text-[11px] text-slate-400">
            {row.original.contactPerson} · {row.original.email}
          </div>
        </div>
      ),
    },
    { accessorKey: 'phone', header: t.common.phone },
    {
      accessorKey: 'leadTimeDays',
      header: t.suppliers.leadTime,
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatNumber(row.original.leadTimeDays, locale)} {t.common.days}
        </span>
      ),
    },
    {
      accessorKey: 'onTimeRate',
      header: t.suppliers.onTimeRate,
      cell: ({ row }) => (
        <Badge tone={row.original.onTimeRate >= 95 ? 'success' : 'info'}>
          {row.original.onTimeRate}%
        </Badge>
      ),
    },
    {
      id: 'linkedSkus',
      header: t.suppliers.preferredSkus,
      cell: ({ row }) => {
        const count = products.filter((p) => p.preferredSupplierId === row.original.id).length;
        return (
          <Badge tone="navy">
            {count} {t.common.skus}
          </Badge>
        );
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
    ...(canManage
      ? [
          {
            id: 'actions',
            header: t.common.actions,
            cell: ({ row }: { row: { original: Supplier } }) => (
              <Button size="xs" variant="ghost" onClick={() => openEdit(row.original)}>
                <Pencil className="w-3.5 h-3.5" />
                <span>{t.common.edit}</span>
              </Button>
            ),
          } as ColumnDef<Supplier, unknown>,
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.nav.suppliers}
        subtitle={t.suppliers.subtitle}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.suppliers }]}
        actions={
          canManage ? (
            <Button onClick={openCreate}>
              <Plus className="w-4 h-4" />
              <span>{t.common.add}</span>
            </Button>
          ) : undefined
        }
      />

      <DataTable
        data={suppliers}
        columns={columns}
        searchPlaceholder={t.suppliers.searchPlaceholder}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t.common.edit : t.common.add}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t.common.code}>
              <input
                required
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                className={inputClass}
              />
            </Field>
            <Field label={t.common.nameEn}>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.common.nameAr}>
              <input
                required
                dir="rtl"
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t.suppliers.supplierCol}>
              <input
                required
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.common.phone}>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.auth.email}>
              <input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t.warehouses.address}>
              <input
                required
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className={inputClass}
              />
            </Field>
            <Field label={t.suppliers.leadTime}>
              <input
                type="number"
                min={0}
                value={form.leadTimeDays}
                onChange={(e) => setForm({ ...form, leadTimeDays: Number(e.target.value) || 0 })}
                className={inputClass}
              />
            </Field>
            <Field label={t.common.status}>
              <Select
                searchable={false}
                value={form.status}
                onChange={(v) => setForm({ ...form, status: v as 'active' | 'inactive' })}
                options={[
                  { value: 'active', label: t.common.active },
                  { value: 'inactive', label: t.common.inactive },
                ]}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit" disabled={saving}>
              {t.common.save}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
