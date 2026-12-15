import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { DataTable } from '../../components/ui/DataTable';
import { Select } from '../../components/ui/Select';
import { formatDateTime } from '../../i18n/formatters';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import type { StockMovement } from '../../types/domain';

export function StockMovementsPage() {
  const { t, locale } = useT();
  const { movements, products, warehouses, locations } = useInventoryStore();
  const [typeFilter, setTypeFilter] = useState('all');

  const filtered = useMemo(
    () => movements.filter((m) => typeFilter === 'all' || m.type === typeFilter),
    [movements, typeFilter]
  );

  const columns: ColumnDef<StockMovement, unknown>[] = [
    {
      accessorKey: 'referenceNumber',
      header: t.movements.reference,
      cell: ({ row }) => (
        <span className="font-mono font-semibold text-[#142A43]">{row.original.referenceNumber}</span>
      ),
    },
    {
      accessorKey: 'type',
      header: t.movements.type,
      cell: ({ row }) => (
        <Badge tone={row.original.quantityDelta > 0 ? 'info' : 'navy'}>
          {t.enums.movementTypes[row.original.type]}
        </Badge>
      ),
    },
    {
      id: 'product',
      header: t.products.productName,
      cell: ({ row }) => {
        const p = products.find((x) => x.id === row.original.productId);
        return p ? (
          <Link to={`/products/${p.id}`} className="hover:underline">
            <div className="font-medium text-[#142A43]">{locale === 'ar' ? p.nameAr : p.name}</div>
            <div className="font-mono text-[11px] text-slate-400">{p.sku}</div>
          </Link>
        ) : (
          row.original.productId
        );
      },
    },
    {
      id: 'location',
      header: t.products.warehouseBinCol,
      cell: ({ row }) => {
        const w = warehouses.find((x) => x.id === row.original.warehouseId);
        const l = locations.find((x) => x.id === row.original.locationId);
        return (
          <span className="text-slate-600">
            <span className="font-semibold text-[#1F4263]">{w?.code}</span> ·{' '}
            <span className="font-mono text-[11px]">{l?.fullPath}</span>
          </span>
        );
      },
    },
    {
      accessorKey: 'quantityDelta',
      header: t.movements.delta,
      cell: ({ row }) => {
        const pos = row.original.quantityDelta > 0;
        return (
          <span className={`font-mono font-bold tabular-nums ${pos ? 'text-emerald-700' : 'text-rose-700'}`}>
            {pos ? `+${row.original.quantityDelta}` : row.original.quantityDelta}
          </span>
        );
      },
    },
    {
      accessorKey: 'balanceAfter',
      header: t.movements.balanceAfter,
      cell: ({ row }) => <span className="font-mono tabular-nums">{row.original.balanceAfter}</span>,
    },
    { accessorKey: 'performedBy', header: t.movements.performedBy },
    {
      accessorKey: 'postedAt',
      header: t.movements.postedAt,
      cell: ({ row }) => <span className="text-slate-500">{formatDateTime(row.original.postedAt, locale)}</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.movements.title}
        subtitle={t.movements.subtitle}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.movements }]}
      />
      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder={t.movements.searchPlaceholder}
        toolbarExtra={
          <Select
            className="w-48"
            searchable={false}
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'all', label: t.movements.allTypes },
              { value: 'goods_receipt', label: t.enums.movementTypes.goods_receipt },
              { value: 'stock_issue', label: t.enums.movementTypes.stock_issue },
              { value: 'transfer_out', label: t.enums.movementTypes.transfer_out },
              { value: 'transfer_in', label: t.enums.movementTypes.transfer_in },
              { value: 'adjustment_in', label: t.enums.movementTypes.adjustment_in },
              { value: 'adjustment_out', label: t.enums.movementTypes.adjustment_out },
              { value: 'return_restock', label: t.enums.movementTypes.return_restock },
              { value: 'reversal', label: t.enums.movementTypes.reversal },
            ]}
          />
        }
      />
    </div>
  );
}
