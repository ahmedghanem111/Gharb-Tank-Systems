import type { ColumnDef } from '@tanstack/react-table';
import { useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { DataTable } from '../../components/ui/DataTable';
import { Select } from '../../components/ui/Select';
import { formatDate, formatNumber } from '../../i18n/formatters';
import { stockflowApi } from '../../services/stockflowApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { BatchRecord, SerialRecord } from '../../types/domain';

export function BatchesSerialsPage() {
  const { t, locale } = useT();
  const { batches, serials, products, warehouses, refreshInventoryAndMovements } = useInventoryStore();
  const canEdit = useAuthStore((s) => s.hasPermission('inventory.post'));
  const addToast = useUiStore((s) => s.addToast);
  const [tab, setTab] = useState<'batches' | 'serials'>('batches');

  const handleBatchStatusChange = async (id: string, status: string) => {
    try {
      await stockflowApi.updateBatchStatus(id, status);
      await refreshInventoryAndMovements();
      addToast({ type: 'success', title: t.common.save });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Update failed',
      });
    }
  };

  const batchColumns: ColumnDef<BatchRecord, unknown>[] = [
    { accessorKey: 'batchNumber', header: t.ops.batchNumber },
    {
      id: 'product',
      header: t.products.productName,
      cell: ({ row }) => {
        const p = products.find((x) => x.id === row.original.productId);
        return p ? (locale === 'ar' ? p.nameAr : p.name) : row.original.productName ?? row.original.productId;
      },
    },
    {
      id: 'warehouse',
      header: t.ops.warehouse,
      cell: ({ row }) => {
        const w = warehouses.find((x) => x.id === row.original.warehouseId);
        return w?.code ?? row.original.warehouseName ?? row.original.warehouseId;
      },
    },
    {
      accessorKey: 'quantity',
      header: t.ops.qty,
      cell: ({ row }) => formatNumber(row.original.quantity, locale),
    },
    {
      accessorKey: 'expiryDate',
      header: t.ops.expiryDate,
      cell: ({ row }) =>
        row.original.expiryDate ? formatDate(row.original.expiryDate, locale) : '-',
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) =>
        canEdit ? (
          <Select
            size="xs"
            searchable={false}
            className="w-36"
            value={row.original.status}
            onChange={(val) => void handleBatchStatusChange(row.original.id, val)}
            options={[
              { value: 'available', label: locale === 'ar' ? 'متاح' : 'Available' },
              { value: 'expiring_soon', label: locale === 'ar' ? 'قارب الانتهاء' : 'Expiring Soon' },
              { value: 'quarantine', label: locale === 'ar' ? 'حجر صحي/جودة' : 'Quarantine' },
              { value: 'expired', label: locale === 'ar' ? 'منتهي الصلاحية' : 'Expired' },
              { value: 'recalled', label: locale === 'ar' ? 'مسحوب' : 'Recalled' },
            ]}
          />
        ) : (
          <Badge tone={row.original.status === 'available' ? 'success' : 'warning'}>
            {row.original.status}
          </Badge>
        ),
    },
  ];

  const serialColumns: ColumnDef<SerialRecord, unknown>[] = [
    { accessorKey: 'serialNumber', header: locale === 'ar' ? 'الرقم التسلسلي' : 'Serial #' },
    {
      id: 'product',
      header: t.products.productName,
      cell: ({ row }) => {
        const p = products.find((x) => x.id === row.original.productId);
        return p ? (locale === 'ar' ? p.nameAr : p.name) : row.original.productName ?? row.original.productId;
      },
    },
    {
      id: 'warehouse',
      header: t.ops.warehouse,
      cell: ({ row }) => {
        const w = warehouses.find((x) => x.id === row.original.warehouseId);
        return w?.code ?? row.original.warehouseName ?? row.original.warehouseId;
      },
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge tone={row.original.status === 'available' ? 'success' : 'info'}>
          {row.original.status}
        </Badge>
      ),
    },
    {
      accessorKey: 'receivedAt',
      header: locale === 'ar' ? 'تاريخ الاستلام' : 'Received',
      cell: ({ row }) => formatDate(row.original.receivedAt, locale),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.nav.batchesSerials}
        subtitle={locale === 'ar' ? 'تتبع التشغيلات وتواريخ الصلاحية والأرقام التسلسلية وإدارة الحجر.' : 'Batch lot expiry monitoring, quarantine controls, and unit serial tracking.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.batchesSerials }]}
      />

      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('batches')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
            tab === 'batches' ? 'bg-[#142A43] text-white' : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          {locale === 'ar' ? `التشغيلات (${batches.length})` : `Batches & Lots (${batches.length})`}
        </button>
        <button
          type="button"
          onClick={() => setTab('serials')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer ${
            tab === 'serials' ? 'bg-[#142A43] text-white' : 'bg-white text-slate-600 border border-slate-200'
          }`}
        >
          {locale === 'ar' ? `الأرقام التسلسلية (${serials.length})` : `Serial Numbers (${serials.length})`}
        </button>
      </div>

      {tab === 'batches' ? (
        <DataTable data={batches} columns={batchColumns} />
      ) : (
        <DataTable data={serials} columns={serialColumns} />
      )}
    </div>
  );
}
