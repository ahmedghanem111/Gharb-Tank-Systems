import type { ColumnDef } from '@tanstack/react-table';
import { ArrowRight, Check, PackageCheck, Plus, Truck, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { formatDate } from '../../i18n/formatters';
import { refId, refObj, stockflowApi } from '../../services/stockflowApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { StockTransfer } from '../../types/domain';

export function StockTransfersPage() {
  const { t, locale } = useT();
  const { products, warehouses, locations, refreshInventoryAndMovements } = useInventoryStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const addToast = useUiStore((s) => s.addToast);

  const [rows, setRows] = useState<StockTransfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    sourceWarehouseId: '',
    destinationWarehouseId: '',
    notes: '',
    items: [{ productId: '', sourceLocationId: '', destinationLocationId: '', requestedQty: 1 }],
  });

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stockflowApi.listStockTransfers();
      setRows(res.data);
    } catch {
      // keep state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await stockflowApi.createStockTransfer(form);
      await loadRows();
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

  const runAction = async (fn: () => Promise<unknown>, title: string) => {
    try {
      await fn();
      await Promise.all([loadRows(), refreshInventoryAndMovements()]);
      addToast({ type: 'success', title });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Action failed',
      });
    }
  };

  const srcLocations = locations.filter((l) => l.warehouseId === form.sourceWarehouseId);
  const dstLocations = locations.filter((l) => l.warehouseId === form.destinationWarehouseId);

  const columns: ColumnDef<StockTransfer, unknown>[] = [
    { accessorKey: 'transferNumber', header: t.ops.transferNumber },
    {
      id: 'route',
      header: `${t.ops.sourceWarehouse} → ${t.ops.destWarehouse}`,
      cell: ({ row }) => {
        const src = refObj(row.original.sourceWarehouseId);
        const dst = refObj(row.original.destinationWarehouseId);
        return (
          <span className="inline-flex items-center gap-1.5 font-medium text-[#142A43]">
            <span>{src ? String(src.code) : refId(row.original.sourceWarehouseId)}</span>
            <ArrowRight className="w-3 h-3 text-slate-400" />
            <span>{dst ? String(dst.code) : refId(row.original.destinationWarehouseId)}</span>
          </span>
        );
      },
    },
    {
      accessorKey: 'transferDate',
      header: t.admin.timestamp,
      cell: ({ row }) => (row.original.transferDate ? formatDate(row.original.transferDate, locale) : '-'),
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge
          tone={
            row.original.status === 'received'
              ? 'success'
              : ['in_transit', 'partially_received'].includes(row.original.status)
                ? 'warning'
                : row.original.status === 'cancelled'
                  ? 'danger'
                  : 'info'
          }
        >
          {row.original.status}
        </Badge>
      ),
    },
    {
      id: 'actions',
      header: t.common.actions,
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1.5">
          {['draft', 'pending_approval'].includes(row.original.status) &&
            hasPermission('transfers.approve') && (
              <Button
                size="xs"
                variant="secondary"
                onClick={() =>
                  void runAction(() => stockflowApi.approveStockTransfer(row.original.id), t.ops.approve)
                }
              >
                <Check className="w-3 h-3" />
                <span>{t.ops.approve}</span>
              </Button>
            )}
          {row.original.status === 'approved' && hasPermission('transfers.create') && (
            <Button
              size="xs"
              onClick={() =>
                void runAction(() => stockflowApi.dispatchStockTransfer(row.original.id), t.ops.dispatch)
              }
            >
              <Truck className="w-3 h-3" />
              <span>{t.ops.dispatch}</span>
            </Button>
          )}
          {['in_transit', 'partially_received'].includes(row.original.status) &&
            hasPermission('transfers.create') && (
              <Button
                size="xs"
                onClick={() =>
                  void runAction(
                    () => stockflowApi.receiveStockTransfer(row.original.id),
                    t.ops.receive
                  )
                }
              >
                <PackageCheck className="w-3 h-3" />
                <span>{t.ops.receive}</span>
              </Button>
            )}
          {['draft', 'pending_approval', 'approved'].includes(row.original.status) &&
            hasPermission('transfers.approve') && (
              <Button
                size="xs"
                variant="danger"
                onClick={() =>
                  void runAction(() => stockflowApi.cancelStockTransfer(row.original.id), t.ops.cancelDoc)
                }
              >
                <XCircle className="w-3 h-3" />
                <span>{t.ops.cancelDoc}</span>
              </Button>
            )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.nav.stockTransfers}
        subtitle={locale === 'ar' ? 'نقل المخزون بين المستودعات مع متابعة المخزون قيد النقل حتى الاستلام.' : 'Transfer stock across warehouses with atomic source deduction, in-transit tracking, and destination receipt.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.stockTransfers }]}
        actions={
          hasPermission('transfers.create') ? (
            <Button
              size="sm"
              onClick={() => {
                const src = warehouses[0]?.id ?? '';
                const dst = warehouses[1]?.id ?? warehouses[0]?.id ?? '';
                setForm({
                  sourceWarehouseId: src,
                  destinationWarehouseId: dst,
                  notes: '',
                  items: [
                    {
                      productId: products[0]?.id ?? '',
                      sourceLocationId: locations.find((l) => l.warehouseId === src)?.id ?? '',
                      destinationLocationId: locations.find((l) => l.warehouseId === dst)?.id ?? '',
                      requestedQty: 1,
                    },
                  ],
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

      <DataTable data={rows} columns={columns} loading={loading} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.nav.stockTransfers} size="lg">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t.ops.sourceWarehouse}>
              <Select
                searchable={false}
                value={form.sourceWarehouseId}
                onChange={(v) => setForm({ ...form, sourceWarehouseId: v })}
                options={warehouses.map((w) => ({
                  value: w.id,
                  label: `${w.code} — ${locale === 'ar' ? w.nameAr : w.name}`,
                }))}
              />
            </Field>
            <Field label={t.ops.destWarehouse}>
              <Select
                searchable={false}
                value={form.destinationWarehouseId}
                onChange={(v) => setForm({ ...form, destinationWarehouseId: v })}
                options={warehouses.map((w) => ({
                  value: w.id,
                  label: `${w.code} — ${locale === 'ar' ? w.nameAr : w.name}`,
                }))}
              />
            </Field>
          </div>

          <div className="space-y-2 border border-slate-200 rounded-md p-3 bg-slate-50">
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-4">
                  <Select
                    size="sm"
                    value={item.productId}
                    onChange={(pid) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], productId: pid };
                      setForm({ ...form, items: next });
                    }}
                    options={products.map((p) => ({
                      value: p.id,
                      label: `${p.sku} — ${locale === 'ar' ? p.nameAr : p.name}`,
                    }))}
                  />
                </div>
                <div className="col-span-3">
                  <Select
                    size="sm"
                    searchable={false}
                    value={item.sourceLocationId}
                    onChange={(lid) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], sourceLocationId: lid };
                      setForm({ ...form, items: next });
                    }}
                    options={srcLocations.map((l) => ({ value: l.id, label: l.fullPath }))}
                  />
                </div>
                <div className="col-span-3">
                  <Select
                    size="sm"
                    searchable={false}
                    value={item.destinationLocationId}
                    onChange={(lid) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], destinationLocationId: lid };
                      setForm({ ...form, items: next });
                    }}
                    options={dstLocations.map((l) => ({ value: l.id, label: l.fullPath }))}
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    min={1}
                    required
                    value={item.requestedQty}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], requestedQty: Number(e.target.value) || 1 };
                      setForm({ ...form, items: next });
                    }}
                    className={inputClass}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
