import type { ColumnDef } from '@tanstack/react-table';
import { Check, CheckCircle2, Plus, Send, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { formatDateTime } from '../../i18n/formatters';
import { refId, refObj, stockflowApi } from '../../services/stockflowApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { StockAdjustment } from '../../types/domain';

export function StockAdjustmentsPage() {
  const { t, locale } = useT();
  const { products, warehouses, locations, refreshInventoryAndMovements } = useInventoryStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const addToast = useUiStore((s) => s.addToast);

  const [rows, setRows] = useState<StockAdjustment[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    warehouseId: '',
    adjustmentType: 'correction' as StockAdjustment['adjustmentType'],
    reason: '',
    items: [{ productId: '', locationId: '', quantityDelta: 1 }],
  });

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stockflowApi.listStockAdjustments();
      setRows(res.data);
    } catch {
      // keep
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
      await stockflowApi.createStockAdjustment(form);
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
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  const whLocations = locations.filter((l) => l.warehouseId === form.warehouseId);

  const columns: ColumnDef<StockAdjustment, unknown>[] = [
    { accessorKey: 'adjustmentNumber', header: t.ops.adjustmentNumber },
    {
      id: 'warehouse',
      header: t.ops.warehouse,
      cell: ({ row }) => {
        const obj = refObj(row.original.warehouseId);
        return obj ? String(obj.code ?? obj.name) : refId(row.original.warehouseId);
      },
    },
    { accessorKey: 'adjustmentType', header: t.ops.adjustmentType },
    { accessorKey: 'reason', header: t.ops.reason },
    {
      accessorKey: 'createdAt',
      header: t.admin.timestamp,
      cell: ({ row }) => formatDateTime(row.original.createdAt, locale),
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge
          tone={
            row.original.status === 'posted'
              ? 'success'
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
          {row.original.status === 'draft' && hasPermission('adjustments.create') && (
            <Button
              size="xs"
              variant="secondary"
              onClick={() =>
                void runAction(() => stockflowApi.submitStockAdjustment(row.original.id), t.ops.submit)
              }
            >
              <Send className="w-3 h-3" />
              <span>{t.ops.submit}</span>
            </Button>
          )}
          {['draft', 'pending_approval'].includes(row.original.status) &&
            hasPermission('adjustments.approve') && (
              <Button
                size="xs"
                onClick={() =>
                  void runAction(() => stockflowApi.approveStockAdjustment(row.original.id), t.ops.approve)
                }
              >
                <Check className="w-3 h-3" />
                <span>{t.ops.approve}</span>
              </Button>
            )}
          {row.original.status === 'approved' && hasPermission('adjustments.approve') && (
            <Button
              size="xs"
              onClick={() =>
                void runAction(() => stockflowApi.postStockAdjustment(row.original.id), t.ops.post)
              }
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>{t.ops.post}</span>
            </Button>
          )}
          {!['posted', 'cancelled'].includes(row.original.status) &&
            hasPermission('adjustments.approve') && (
              <Button
                size="xs"
                variant="danger"
                onClick={() =>
                  void runAction(() => stockflowApi.cancelStockAdjustment(row.original.id), t.ops.cancelDoc)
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
        title={t.nav.stockAdjustments}
        subtitle={locale === 'ar' ? 'تسويات المخزون المعتمدة للزيادة أو النقص أو التالف.' : 'Authorized quantity increases, write-offs, damage logs, and inventory corrections.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.stockAdjustments }]}
        actions={
          hasPermission('adjustments.create') ? (
            <Button
              size="sm"
              onClick={() => {
                const whId = warehouses[0]?.id ?? '';
                const locId = locations.find((l) => l.warehouseId === whId)?.id ?? '';
                setForm({
                  warehouseId: whId,
                  adjustmentType: 'correction',
                  reason: '',
                  items: [{ productId: products[0]?.id ?? '', locationId: locId, quantityDelta: 1 }],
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.nav.stockAdjustments} size="lg">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t.ops.warehouse}>
              <Select
                searchable={false}
                value={form.warehouseId}
                onChange={(v) => setForm({ ...form, warehouseId: v })}
                options={warehouses.map((w) => ({
                  value: w.id,
                  label: `${w.code} — ${locale === 'ar' ? w.nameAr : w.name}`,
                }))}
              />
            </Field>
            <Field label={t.ops.adjustmentType}>
              <Select
                searchable={false}
                value={form.adjustmentType}
                onChange={(v) => setForm({ ...form, adjustmentType: v as StockAdjustment['adjustmentType'] })}
                options={[
                  { value: 'correction', label: 'Correction' },
                  { value: 'increase', label: 'Increase (+)' },
                  { value: 'decrease', label: 'Decrease (-)' },
                  { value: 'damage', label: 'Damage (-)' },
                  { value: 'loss', label: 'Loss (-)' },
                ]}
              />
            </Field>
            <Field label={t.ops.reason}>
              <input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={inputClass} />
            </Field>
          </div>

          <div className="space-y-2 border border-slate-200 rounded-md p-3 bg-slate-50">
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-5">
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
                <div className="col-span-4">
                  <Select
                    size="sm"
                    searchable={false}
                    value={item.locationId}
                    onChange={(lid) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], locationId: lid };
                      setForm({ ...form, items: next });
                    }}
                    options={whLocations.map((l) => ({ value: l.id, label: l.fullPath }))}
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    required
                    value={item.quantityDelta}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], quantityDelta: Number(e.target.value) };
                      setForm({ ...form, items: next });
                    }}
                    className={inputClass}
                    placeholder="+/- Qty"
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
