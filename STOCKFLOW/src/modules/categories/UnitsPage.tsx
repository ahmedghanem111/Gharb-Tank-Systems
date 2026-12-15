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
import { stockflowApi } from '../../services/stockflowApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { Unit } from '../../types/domain';

export function UnitsPage() {
  const { t, locale } = useT();
  const { units, hydrateFromApi } = useInventoryStore();
  const canManage = useAuthStore((s) => s.hasPermission('units.manage'));
  const addToast = useUiStore((s) => s.addToast);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [form, setForm] = useState({
    code: '',
    name: '',
    nameAr: '',
    abbreviation: '',
    allowDecimal: false,
    status: 'active' as 'active' | 'inactive',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await stockflowApi.updateUnit(editing.id, form);
      } else {
        await stockflowApi.createUnit(form);
      }
      await hydrateFromApi();
      setOpen(false);
      addToast({ type: 'success', title: t.common.save });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  const columns: ColumnDef<Unit, unknown>[] = [
    { accessorKey: 'code', header: t.common.code },
    {
      accessorKey: 'name',
      header: t.common.name,
      cell: ({ row }) => (locale === 'ar' ? row.original.nameAr : row.original.name),
    },
    { accessorKey: 'abbreviation', header: locale === 'ar' ? 'الاختصار' : 'Abbreviation' },
    {
      accessorKey: 'allowDecimal',
      header: locale === 'ar' ? 'كسور عشرية' : 'Decimals',
      cell: ({ row }) => (
        <Badge tone={row.original.allowDecimal ? 'info' : 'neutral'}>
          {row.original.allowDecimal ? (locale === 'ar' ? 'نعم' : 'Yes') : locale === 'ar' ? 'لا' : 'No'}
        </Badge>
      ),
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
            cell: ({ row }: { row: { original: Unit } }) => (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  setEditing(row.original);
                  setForm({
                    code: row.original.code,
                    name: row.original.name,
                    nameAr: row.original.nameAr,
                    abbreviation: row.original.abbreviation,
                    allowDecimal: row.original.allowDecimal,
                    status: row.original.status,
                  });
                  setOpen(true);
                }}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{t.common.edit}</span>
              </Button>
            ),
          } as ColumnDef<Unit, unknown>,
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.nav.units}
        subtitle={locale === 'ar' ? 'إدارة وحدات القياس الأساسية والتحويلية للمنتجات' : 'Configure standard base and packaging units of measure.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.units }]}
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setForm({
                  code: '',
                  name: '',
                  nameAr: '',
                  abbreviation: '',
                  allowDecimal: false,
                  status: 'active',
                });
                setOpen(true);
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.common.add}</span>
            </Button>
          ) : undefined
        }
      />

      <DataTable data={units} columns={columns} />

      <Modal open={open} onClose={() => setOpen(false)} title={editing ? t.common.edit : t.common.add}>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.common.code}>
              <input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className={inputClass} />
            </Field>
            <Field label={locale === 'ar' ? 'الاختصار' : 'Abbreviation'}>
              <input required value={form.abbreviation} onChange={(e) => setForm({ ...form, abbreviation: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.common.nameEn}>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputClass} />
            </Field>
            <Field label={t.common.nameAr}>
              <input required dir="rtl" value={form.nameAr} onChange={(e) => setForm({ ...form, nameAr: e.target.value })} className={inputClass} />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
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
            <label className="flex items-center gap-2 text-xs p-2 border border-slate-200 rounded cursor-pointer">
              <input
                type="checkbox"
                checked={form.allowDecimal}
                onChange={(e) => setForm({ ...form, allowDecimal: e.target.checked })}
                className="h-4 w-4 accent-[#142A43]"
              />
              <span>{locale === 'ar' ? 'السماح بالكميات العشرية' : 'Allow Decimal Quantities'}</span>
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
