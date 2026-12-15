import type { ColumnDef } from '@tanstack/react-table';
import { LockOpen, Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { formatDateTime, formatNumber } from '../../i18n/formatters';
import { refId, refObj, stockflowApi } from '../../services/stockflowApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { StockReservation } from '../../types/domain';

export function ReservationsPage() {
  const { t, locale } = useT();
  const { products, warehouses, locations, refreshInventoryAndMovements } = useInventoryStore();
  const canReserve = useAuthStore((s) => s.hasPermission('inventory.reserve'));
  const addToast = useUiStore((s) => s.addToast);

  const [rows, setRows] = useState<StockReservation[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    productId: '',
    warehouseId: '',
    locationId: '',
    quantity: 1,
    referenceNumber: 'MAN-RSV-01',
    notes: '',
  });

  const loadRows = useCallback(async () => {
    try {
      const res = await stockflowApi.listReservations();
      setRows(res.data);
    } catch {
      // ignore if offline
    }
  }, []);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await stockflowApi.createReservation(form);
      await Promise.all([loadRows(), refreshInventoryAndMovements()]);
      setModalOpen(false);
      addToast({ type: 'success', title: t.common.save });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  const handleRelease = async (row: StockReservation) => {
    try {
      await stockflowApi.releaseReservation(row.id, row.remainingQty, 'Released by user');
      await Promise.all([loadRows(), refreshInventoryAndMovements()]);
      addToast({ type: 'success', title: t.ops.release });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  const whLocations = locations.filter((l) => l.warehouseId === form.warehouseId);

  const columns: ColumnDef<StockReservation, unknown>[] = [
    { accessorKey: 'referenceNumber', header: t.movements.reference },
    {
      id: 'product',
      header: t.products.productName,
      cell: ({ row }) => {
        const obj = refObj(row.original.productId);
        if (obj) return locale === 'ar' ? String(obj.nameAr ?? obj.name) : String(obj.name);
        const p = products.find((x) => x.id === refId(row.original.productId));
        return p ? (locale === 'ar' ? p.nameAr : p.name) : refId(row.original.productId);
      },
    },
    {
      id: 'warehouse',
      header: t.ops.warehouse,
      cell: ({ row }) => {
        const obj = refObj(row.original.warehouseId);
        return obj ? String(obj.code ?? obj.name) : refId(row.original.warehouseId);
      },
    },
    {
      accessorKey: 'reservedQty',
      header: locale === 'ar' ? 'الكمية المحجوزة' : 'Reserved',
      cell: ({ row }) => formatNumber(row.original.reservedQty, locale),
    },
    {
      accessorKey: 'remainingQty',
      header: locale === 'ar' ? 'المتبقي' : 'Remaining',
      cell: ({ row }) => formatNumber(row.original.remainingQty, locale),
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge tone={row.original.status === 'released' ? 'neutral' : 'info'}>
          {row.original.status}
        </Badge>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: t.admin.timestamp,
      cell: ({ row }) => formatDateTime(row.original.createdAt, locale),
    },
    ...(canReserve
      ? [
          {
            id: 'actions',
            header: t.common.actions,
            cell: ({ row }: { row: { original: StockReservation } }) =>
              row.original.status !== 'released' ? (
                <Button size="xs" variant="secondary" onClick={() => void handleRelease(row.original)}>
                  <LockOpen className="w-3.5 h-3.5" />
                  <span>{t.ops.release}</span>
                </Button>
              ) : null,
          } as ColumnDef<StockReservation, unknown>,
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.nav.reservations}
        subtitle={locale === 'ar' ? 'إدارة الحجوزات النشطة وفك الحجز مع ضمان عدم تداخل الصرف' : 'Manage active stock holds preventing overselling across warehouses.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.reservations }]}
        actions={
          canReserve ? (
            <Button
              size="sm"
              onClick={() => {
                setForm({
                  productId: products[0]?.id ?? '',
                  warehouseId: warehouses[0]?.id ?? '',
                  locationId: locations.find((l) => l.warehouseId === warehouses[0]?.id)?.id ?? '',
                  quantity: 1,
                  referenceNumber: `RSV-${Date.now().toString().slice(-4)}`,
                  notes: '',
                });
                setModalOpen(true);
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.common.add}</span>
            </Button>
          ) : undefined
        }
      />

      <DataTable data={rows} columns={columns} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.nav.reservations}>
        <form onSubmit={handleCreate} className="space-y-3">
          <Field label={t.products.productName}>
            <Select
              value={form.productId}
              onChange={(v) => setForm({ ...form, productId: v })}
              options={products.map((p) => ({
                value: p.id,
                label: `${p.sku} — ${locale === 'ar' ? p.nameAr : p.name}`,
              }))}
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.ops.warehouse}>
              <Select
                searchable={false}
                value={form.warehouseId}
                onChange={(v) =>
                  setForm({
                    ...form,
                    warehouseId: v,
                    locationId: locations.find((l) => l.warehouseId === v)?.id ?? '',
                  })
                }
                options={warehouses.map((w) => ({
                  value: w.id,
                  label: `${w.code} — ${locale === 'ar' ? w.nameAr : w.name}`,
                }))}
              />
            </Field>
            <Field label={t.ops.location}>
              <Select
                searchable={false}
                value={form.locationId}
                onChange={(v) => setForm({ ...form, locationId: v })}
                options={whLocations.map((l) => ({ value: l.id, label: l.fullPath }))}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.ops.qty}>
              <input type="number" min={1} required value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) || 1 })} className={inputClass} />
            </Field>
            <Field label={t.movements.reference}>
              <input required value={form.referenceNumber} onChange={(e) => setForm({ ...form, referenceNumber: e.target.value.toUpperCase() })} className={inputClass} />
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>{t.common.cancel}</Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
