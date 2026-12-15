import type { ColumnDef } from '@tanstack/react-table';
import { Download, Eye } from 'lucide-react';
import { useMemo, useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/DataTable';
import { Select } from '../../components/ui/Select';
import { formatCurrency, formatNumber } from '../../i18n/formatters';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  computeAvailableQty,
  computeStockStatus,
  useInventoryStore,
} from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { InventoryStatus, StockBalance } from '../../types/domain';
import { StockDetailDrawer } from './StockDetailDrawer';

interface EnrichedBalance {
  balance: StockBalance;
  productName: string;
  sku: string;
  unit: string;
  warehouseCode: string;
  warehouseName: string;
  locationPath: string;
  availableQty: number;
  valuation: number;
  status: InventoryStatus;
}

export function InventoryPage() {
  const { t, locale } = useT();
  const { products, warehouses, locations, stockBalances, settings } = useInventoryStore();
  const canAccessWarehouse = useAuthStore((s) => s.canAccessWarehouse);
  const addToast = useUiStore((s) => s.addToast);

  const [warehouseFilter, setWarehouseFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedBalance, setSelectedBalance] = useState<StockBalance | null>(null);

  const rows = useMemo<EnrichedBalance[]>(() => {
    return stockBalances
      .filter((b) => canAccessWarehouse(b.warehouseId))
      .map((b) => {
        const p = products.find((x) => x.id === b.productId);
        const w = warehouses.find((x) => x.id === b.warehouseId);
        const l = locations.find((x) => x.id === b.locationId);
        const availableQty = computeAvailableQty(b);
        const status = computeStockStatus(b, p);
        return {
          balance: b,
          productName: p ? (locale === 'ar' ? p.nameAr : p.name) : b.productId,
          sku: p?.sku ?? '-',
          unit: p ? (locale === 'ar' ? p.baseUnitAr : p.baseUnit) : '',
          warehouseCode: w?.code ?? '-',
          warehouseName: w ? (locale === 'ar' ? w.nameAr : w.name) : '-',
          locationPath: l?.fullPath ?? '-',
          availableQty,
          valuation: b.onHandQty * b.unitCost,
          status,
        };
      })
      .filter((row) => {
        if (warehouseFilter !== 'all' && row.balance.warehouseId !== warehouseFilter) return false;
        if (statusFilter !== 'all' && row.status !== statusFilter) return false;
        return true;
      });
  }, [stockBalances, products, warehouses, locations, locale, warehouseFilter, statusFilter, canAccessWarehouse]);

  const summary = useMemo(() => {
    return {
      totalOnHand: rows.reduce((s, r) => s + r.balance.onHandQty, 0),
      totalReserved: rows.reduce((s, r) => s + r.balance.reservedQty, 0),
      totalAvailable: rows.reduce((s, r) => s + r.availableQty, 0),
      totalValuation: rows.reduce((s, r) => s + r.valuation, 0),
    };
  }, [rows]);

  const handleExport = () => {
    const header = [
      'SKU',
      'Product',
      'Warehouse',
      'Location',
      'OnHand',
      'Reserved',
      'Available',
      'Incoming',
      'Outgoing',
      'Unit',
      'Valuation',
      'Status',
    ];
    const lines = rows.map((r) => [
      r.sku,
      `"${r.productName.replace(/"/g, '""')}"`,
      r.warehouseCode,
      r.locationPath,
      r.balance.onHandQty,
      r.balance.reservedQty,
      r.availableQty,
      r.balance.incomingQty,
      r.balance.outgoingQty,
      r.unit,
      r.valuation.toFixed(2),
      r.status,
    ]);
    const csv = [header.join(','), ...lines.map((l) => l.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stockflow-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    addToast({ type: 'success', title: 'Inventory exported to CSV' });
  };

  const columns: ColumnDef<EnrichedBalance, unknown>[] = [
    {
      accessorKey: 'sku',
      header: t.products.sku,
      cell: ({ row }) => (
        <span className="font-mono text-[11px] font-semibold text-[#142A43]">{row.original.sku}</span>
      ),
    },
    {
      accessorKey: 'productName',
      header: t.products.productName,
      cell: ({ row }) => (
        <span className="font-medium text-[#142A43] line-clamp-1 max-w-[240px]">
          {row.original.productName}
        </span>
      ),
    },
    {
      accessorKey: 'warehouseCode',
      header: t.inventory.warehouseCol,
      cell: ({ row }) => (
        <div>
          <div className="font-mono text-[11px] font-semibold text-[#1F4263]">
            {row.original.warehouseCode}
          </div>
          <div className="font-mono text-[10px] text-slate-400">{row.original.locationPath}</div>
        </div>
      ),
    },
    {
      id: 'onHand',
      header: t.inventory.onHand,
      accessorFn: (r) => r.balance.onHandQty,
      cell: ({ row }) => (
        <span className="font-semibold text-[#142A43] tabular-nums">
          {formatNumber(row.original.balance.onHandQty, locale)}
        </span>
      ),
    },
    {
      id: 'reserved',
      header: t.inventory.reserved,
      accessorFn: (r) => r.balance.reservedQty,
      cell: ({ row }) => (
        <span className="text-amber-700 tabular-nums">
          {formatNumber(row.original.balance.reservedQty, locale)}
        </span>
      ),
    },
    {
      accessorKey: 'availableQty',
      header: t.inventory.available,
      cell: ({ row }) => (
        <span className="font-bold text-emerald-700 tabular-nums">
          {formatNumber(row.original.availableQty, locale)}
        </span>
      ),
    },
    {
      id: 'inOut',
      header: `${t.inventory.incoming} / ${t.inventory.outgoing}`,
      enableSorting: false,
      cell: ({ row }) => (
        <span className="text-[11px] font-mono text-slate-500 tabular-nums">
          +{row.original.balance.incomingQty} / -{row.original.balance.outgoingQty}
        </span>
      ),
    },
    {
      accessorKey: 'valuation',
      header: t.inventory.valuation,
      cell: ({ row }) => (
        <span className="font-medium text-[#142A43] tabular-nums">
          {formatCurrency(row.original.valuation, settings.currency, locale)}
        </span>
      ),
    },
    {
      accessorKey: 'status',
      header: t.inventory.stockStatus,
      cell: ({ row }) => {
        const s = row.original.status;
        return (
          <Badge
            tone={
              s === 'in_stock'
                ? 'success'
                : s === 'low_stock'
                ? 'warning'
                : s === 'out_of_stock'
                ? 'danger'
                : 'info'
            }
          >
            {t.inventory.statuses[s]}
          </Badge>
        );
      },
    },
    {
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: ({ row }) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedBalance(row.original.balance);
          }}
          className="p-1.5 rounded text-slate-500 hover:text-[#142A43] hover:bg-slate-100 cursor-pointer"
          title={t.common.viewDetails}
        >
          <Eye className="w-3.5 h-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.inventory.title}
        subtitle={t.inventory.subtitle}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.inventory }]}
        actions={
          <Button variant="outline" icon={<Download className="w-3.5 h-3.5" />} onClick={handleExport}>
            {t.common.exportCsv}
          </Button>
        }
      />

      {/* Valuation & Quantity Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card padding="sm">
          <div className="text-[11px] text-slate-500">{t.inventory.onHand}</div>
          <div className="text-lg font-bold text-[#142A43] tabular-nums">
            {formatNumber(summary.totalOnHand, locale)}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-[11px] text-slate-500">{t.inventory.reserved}</div>
          <div className="text-lg font-bold text-amber-700 tabular-nums">
            {formatNumber(summary.totalReserved, locale)}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-[11px] text-slate-500">{t.inventory.available}</div>
          <div className="text-lg font-bold text-emerald-700 tabular-nums">
            {formatNumber(summary.totalAvailable, locale)}
          </div>
        </Card>
        <Card padding="sm">
          <div className="text-[11px] text-slate-500">{t.inventory.valuation}</div>
          <div className="text-lg font-bold text-[#142A43] tabular-nums">
            {formatCurrency(summary.totalValuation, settings.currency, locale)}
          </div>
        </Card>
      </div>

      <DataTable
        data={rows}
        columns={columns}
        onRowClick={(r) => setSelectedBalance(r.balance)}
        searchPlaceholder={t.inventory.searchPlaceholder}
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="w-56"
              value={warehouseFilter}
              onChange={setWarehouseFilter}
              options={[
                { value: 'all', label: t.inventory.allWarehouses },
                ...warehouses
                  .filter((w) => canAccessWarehouse(w.id))
                  .map((w) => ({
                    value: w.id,
                    label: locale === 'ar' ? w.nameAr : w.name,
                    sublabel: w.code,
                  })),
              ]}
            />
            <Select
              className="w-40"
              searchable={false}
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: t.inventory.allStatuses },
                { value: 'in_stock', label: t.inventory.statuses.in_stock },
                { value: 'low_stock', label: t.inventory.statuses.low_stock },
                { value: 'out_of_stock', label: t.inventory.statuses.out_of_stock },
                { value: 'overstock', label: t.inventory.statuses.overstock },
                { value: 'reserved', label: t.inventory.statuses.reserved },
              ]}
            />
          </div>
        }
      />

      <StockDetailDrawer balance={selectedBalance} onClose={() => setSelectedBalance(null)} />
    </div>
  );
}
