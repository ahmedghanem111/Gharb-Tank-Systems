import type { ColumnDef } from '@tanstack/react-table';
import { Archive, Download, Edit, Eye, Plus, RotateCcw, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable } from '../../components/ui/DataTable';
import { Select } from '../../components/ui/Select';
import { formatCurrency, formatNumber } from '../../i18n/formatters';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { Product } from '../../types/domain';
import { ProductFormModal } from './ProductFormModal';

export function ProductsPage() {
  const { t, locale } = useT();
  const navigate = useNavigate();
  const {
    products,
    categories,
    brands,
    stockBalances,
    settings,
    archiveProducts,
    restoreProduct,
    createProduct,
  } = useInventoryStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const currentUser = useAuthStore((s) => s.getCurrentUser());
  const addToast = useUiStore((s) => s.addToast);

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [trackingFilter, setTrackingFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [archiveConfirm, setArchiveConfirm] = useState<{ ids: string[]; clear?: () => void } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const onHandMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of stockBalances) {
      map.set(b.productId, (map.get(b.productId) ?? 0) + b.onHandQty);
    }
    return map;
  }, [stockBalances]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.categoryId !== categoryFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (trackingFilter !== 'all' && p.trackingType !== trackingFilter) return false;
      return true;
    });
  }, [products, categoryFilter, statusFilter, trackingFilter]);

  const handleExportCsv = () => {
    const header = ['SKU', 'Name', 'Barcode', 'Category', 'Brand', 'PurchasePrice', 'SellingPrice', 'Status', 'Tracking'];
    const rows = filteredProducts.map((p) => [
      p.sku,
      `"${p.name.replace(/"/g, '""')}"`,
      p.barcode,
      categories.find((c) => c.id === p.categoryId)?.name ?? '',
      brands.find((b) => b.id === p.brandId)?.name ?? '',
      p.purchasePrice,
      p.sellingPrice,
      p.status,
      p.trackingType,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `stockflow-products-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    addToast({ type: 'success', title: 'CSV exported', description: `${filteredProducts.length} products downloaded.` });
  };

  const handleImportCsv = async (file: File) => {
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    if (lines.length < 2) {
      addToast({ type: 'warning', title: 'Empty CSV file', description: 'Include a header row and at least one product row.' });
      return;
    }
    let imported = 0;
    for (const line of lines.slice(1)) {
      const [sku, name, barcode, , , purchasePrice, sellingPrice] = line.split(',').map((s) => s.replace(/^"|"$/g, '').trim());
      if (!sku || !name) continue;
      if (products.some((p) => p.sku.toLowerCase() === sku.toLowerCase())) continue;
      createProduct(
        {
          sku,
          name,
          nameAr: name,
          barcode: barcode || `628${Math.floor(1000000000 + Math.random() * 8999999999)}`,
          categoryId: categories[0]?.id ?? 'cat-ind',
          brandId: brands[0]?.id ?? 'brd-siemens',
          description: 'Imported via CSV',
          baseUnit: 'Unit',
          baseUnitAr: 'وحدة',
          additionalUnits: [],
          purchasePrice: Number(purchasePrice) || 0,
          sellingPrice: Number(sellingPrice) || 0,
          minStockLevel: 10,
          maxStockLevel: 100,
          reorderPoint: 15,
          preferredSupplierId: 'sup-1',
          status: 'active',
          trackingType: 'none',
          variants: [],
        },
        currentUser.fullName
      );
      imported += 1;
    }
    addToast({
      type: imported > 0 ? 'success' : 'info',
      title: `Imported ${imported} product(s)`,
      description: imported === 0 ? 'No new unique SKUs found in CSV.' : undefined,
    });
  };

  const columns: ColumnDef<Product, unknown>[] = [
    {
      accessorKey: 'sku',
      header: t.products.sku,
      cell: ({ row }) => (
        <span className="font-mono text-[11px] font-semibold text-[#142A43]">
          {row.original.sku}
        </span>
      ),
    },
    {
      accessorKey: 'name',
      header: t.products.productName,
      cell: ({ row }) => {
        const cat = categories.find((c) => c.id === row.original.categoryId);
        const brand = brands.find((b) => b.id === row.original.brandId);
        return (
          <div className="min-w-[200px]">
            <div className="font-medium text-[#142A43]">
              {locale === 'ar' ? row.original.nameAr : row.original.name}
            </div>
            <div className="text-[11px] text-slate-400">
              {cat ? (locale === 'ar' ? cat.nameAr : cat.name) : ''} ·{' '}
              {brand ? (locale === 'ar' ? brand.nameAr : brand.name) : ''}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'barcode',
      header: t.products.barcode,
      cell: ({ row }) => <span className="font-mono text-[11px] text-slate-500">{row.original.barcode}</span>,
    },
    {
      id: 'onHand',
      header: t.products.totalOnHand,
      accessorFn: (row) => onHandMap.get(row.id) ?? 0,
      cell: ({ row }) => {
        const qty = onHandMap.get(row.original.id) ?? 0;
        const unit = locale === 'ar' ? row.original.baseUnitAr : row.original.baseUnit;
        return (
          <span className="font-semibold text-[#142A43] tabular-nums">
            {formatNumber(qty, locale)} <span className="text-[11px] font-normal text-slate-400">{unit}</span>
          </span>
        );
      },
    },
    {
      accessorKey: 'purchasePrice',
      header: t.products.purchasePrice,
      cell: ({ row }) => (
        <span className="tabular-nums text-slate-600">
          {formatCurrency(row.original.purchasePrice, settings.currency, locale)}
        </span>
      ),
    },
    {
      accessorKey: 'sellingPrice',
      header: t.products.sellingPrice,
      cell: ({ row }) => (
        <span className="tabular-nums font-medium text-[#142A43]">
          {formatCurrency(row.original.sellingPrice, settings.currency, locale)}
        </span>
      ),
    },
    {
      accessorKey: 'trackingType',
      header: t.products.trackingType,
      cell: ({ row }) => (
        <Badge tone={row.original.trackingType === 'none' ? 'neutral' : 'info'}>
          {t.enums.tracking[row.original.trackingType]}
        </Badge>
      ),
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge
          tone={
            row.original.status === 'active'
              ? 'success'
              : row.original.status === 'draft'
              ? 'warning'
              : 'neutral'
          }
        >
          {t.common[row.original.status]}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: t.common.actions,
      enableSorting: false,
      cell: ({ row }) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/products/${row.original.id}`)}
            className="p-1.5 rounded text-slate-500 hover:text-[#142A43] hover:bg-slate-100 cursor-pointer"
            title={t.common.viewDetails}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          {hasPermission('products.edit') && (
            <button
              type="button"
              onClick={() => {
                setEditingProduct(row.original);
                setModalOpen(true);
              }}
              className="p-1.5 rounded text-slate-500 hover:text-[#142A43] hover:bg-slate-100 cursor-pointer"
              title={t.common.edit}
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
          )}
          {hasPermission('products.archive') &&
            (row.original.status === 'archived' ? (
              <button
                type="button"
                onClick={() => {
                  restoreProduct(row.original.id, currentUser.fullName);
                  addToast({ type: 'success', title: 'Product restored' });
                }}
                className="p-1.5 rounded text-emerald-600 hover:bg-emerald-50 cursor-pointer"
                title={t.common.restore}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setArchiveConfirm({ ids: [row.original.id] })}
                className="p-1.5 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                title={t.common.archive}
              >
                <Archive className="w-3.5 h-3.5" />
              </button>
            ))}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.products.title}
        subtitle={t.products.subtitle}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.products }]}
        actions={
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImportCsv(file);
                e.target.value = '';
              }}
            />
            {hasPermission('products.create') && (
              <Button
                variant="outline"
                icon={<Upload className="w-3.5 h-3.5" />}
                onClick={() => fileInputRef.current?.click()}
              >
                {t.common.importCsv}
              </Button>
            )}
            <Button
              variant="outline"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={handleExportCsv}
            >
              {t.common.exportCsv}
            </Button>
            {hasPermission('products.create') && (
              <Button
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  setEditingProduct(null);
                  setModalOpen(true);
                }}
              >
                {t.products.createProduct}
              </Button>
            )}
          </>
        }
      />

      <DataTable
        data={filteredProducts}
        columns={columns}
        enableSelection={hasPermission('products.archive')}
        onRowClick={(row) => navigate(`/products/${row.id}`)}
        searchPlaceholder={t.products.searchPlaceholder}
        bulkActions={(selected, clear) => (
          <Button
            size="xs"
            variant="danger"
            icon={<Archive className="w-3 h-3" />}
            onClick={() => setArchiveConfirm({ ids: selected.map((s) => s.id), clear })}
          >
            {t.products.bulkArchive} ({selected.length})
          </Button>
        )}
        toolbarExtra={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              className="w-44"
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={[
                { value: 'all', label: t.products.allCategories },
                ...categories.map((c) => ({
                  value: c.id,
                  label: locale === 'ar' ? c.nameAr : c.name,
                })),
              ]}
            />
            <Select
              className="w-40"
              searchable={false}
              value={trackingFilter}
              onChange={setTrackingFilter}
              options={[
                { value: 'all', label: t.products.allTracking },
                { value: 'none', label: t.enums.tracking.none },
                { value: 'batch', label: t.enums.tracking.batch },
                { value: 'serial', label: t.enums.tracking.serial },
                { value: 'expiry', label: t.enums.tracking.expiry },
              ]}
            />
            <Select
              className="w-36"
              searchable={false}
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: t.products.allStatuses },
                { value: 'active', label: t.common.active },
                { value: 'draft', label: t.common.draft },
                { value: 'archived', label: t.common.archived },
              ]}
            />
          </div>
        }
      />

      <ProductFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editingProduct={editingProduct}
      />

      <ConfirmDialog
        open={Boolean(archiveConfirm)}
        onClose={() => setArchiveConfirm(null)}
        title={t.products.archiveTitle}
        description={t.products.archiveConfirmText}
        confirmLabel={t.common.archive}
        cancelLabel={t.common.cancel}
        onConfirm={() => {
          if (!archiveConfirm) return;
          archiveProducts(archiveConfirm.ids, currentUser.fullName);
          archiveConfirm.clear?.();
          addToast({ type: 'info', title: 'Product(s) archived' });
        }}
      />
    </div>
  );
}
