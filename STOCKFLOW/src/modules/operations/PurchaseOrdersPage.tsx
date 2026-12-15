import type { ColumnDef } from '@tanstack/react-table';
import { Check, Plus, Send, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { formatCurrency, formatDate } from '../../i18n/formatters';
import { refId, refObj, stockflowApi } from '../../services/stockflowApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { PurchaseOrder } from '../../types/domain';

function toneForStatus(status: string): 'neutral' | 'info' | 'warning' | 'success' | 'danger' {
  if (['received', 'completed', 'approved'].includes(status)) return 'success';
  if (['pending_approval', 'partially_received'].includes(status)) return 'warning';
  if (status === 'cancelled') return 'danger';
  return 'neutral';
}

export function PurchaseOrdersPage() {
  const { t, locale } = useT();
  const { products, suppliers, warehouses, settings, refreshInventoryAndMovements } =
    useInventoryStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const addToast = useUiStore((s) => s.addToast);

  const [rows, setRows] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    supplierId: '',
    warehouseId: '',
    expectedDeliveryDate: '',
    notes: '',
    items: [{ productId: '', orderedQty: 10, unitPrice: 100 }],
  });

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stockflowApi.listPurchaseOrders({
        status: statusFilter || undefined,
      });
      setRows(res.data);
    } catch {
      // keep existing
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await stockflowApi.createPurchaseOrder({
        ...form,
        expectedDeliveryDate: form.expectedDeliveryDate || undefined,
      });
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

  const runAction = async (fn: () => Promise<unknown>, successMsg: string) => {
    try {
      await fn();
      await Promise.all([loadRows(), refreshInventoryAndMovements()]);
      addToast({ type: 'success', title: successMsg });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Action failed',
      });
    }
  };

  const columns: ColumnDef<PurchaseOrder, unknown>[] = [
    { accessorKey: 'poNumber', header: t.ops.poNumber },
    {
      id: 'supplier',
      header: t.ops.supplier,
      cell: ({ row }) => {
        const obj = refObj(row.original.supplierId);
        if (obj) return locale === 'ar' ? String(obj.nameAr ?? obj.name) : String(obj.name);
        const s = suppliers.find((x) => x.id === refId(row.original.supplierId));
        return s ? (locale === 'ar' ? s.nameAr : s.name) : refId(row.original.supplierId);
      },
    },
    {
      id: 'warehouse',
      header: t.ops.warehouse,
      cell: ({ row }) => {
        const obj = refObj(row.original.warehouseId);
        if (obj) return String(obj.code ?? obj.name);
        const w = warehouses.find((x) => x.id === refId(row.original.warehouseId));
        return w?.code ?? refId(row.original.warehouseId);
      },
    },
    {
      accessorKey: 'orderDate',
      header: t.admin.timestamp,
      cell: ({ row }) => (row.original.orderDate ? formatDate(row.original.orderDate, locale) : '-'),
    },
    {
      accessorKey: 'totalAmount',
      header: t.ops.totalAmount,
      cell: ({ row }) => formatCurrency(row.original.totalAmount, settings.currency, locale),
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => <Badge tone={toneForStatus(row.original.status)}>{row.original.status}</Badge>,
    },
    {
      id: 'actions',
      header: t.common.actions,
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1.5">
          {row.original.status === 'draft' && hasPermission('po.create') && (
            <Button
              size="xs"
              variant="secondary"
              onClick={() => void runAction(() => stockflowApi.submitPurchaseOrder(row.original.id), t.ops.submit)}
            >
              <Send className="w-3 h-3" />
              <span>{t.ops.submit}</span>
            </Button>
          )}
          {['draft', 'pending_approval'].includes(row.original.status) && hasPermission('po.approve') && (
            <Button
              size="xs"
              onClick={() => void runAction(() => stockflowApi.approvePurchaseOrder(row.original.id), t.ops.approve)}
            >
              <Check className="w-3 h-3" />
              <span>{t.ops.approve}</span>
            </Button>
          )}
          {['draft', 'pending_approval', 'approved'].includes(row.original.status) && hasPermission('po.approve') && (
            <Button
              size="xs"
              variant="danger"
              onClick={() => void runAction(() => stockflowApi.cancelPurchaseOrder(row.original.id), t.ops.cancelDoc)}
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
        title={t.nav.purchaseOrders}
        subtitle={locale === 'ar' ? 'إنشاء أوامر الشراء واعتمادها وتتبع التوريد للمستودعات.' : 'Create supplier purchase orders, enforce approvals, and track expected inbound stock.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.purchaseOrders }]}
        actions={
          <div className="flex items-center gap-2">
            <Select
              size="sm"
              searchable={false}
              className="w-44"
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: '', label: t.ops.allStatuses },
                { value: 'draft', label: t.common.draft },
                { value: 'pending_approval', label: 'Pending Approval' },
                { value: 'approved', label: 'Approved' },
                { value: 'partially_received', label: 'Partially Received' },
                { value: 'received', label: 'Received' },
              ]}
            />
            {hasPermission('po.create') && (
              <Button
                size="sm"
                onClick={() => {
                  const defaultProd = products[0];
                  setForm({
                    supplierId: suppliers[0]?.id ?? '',
                    warehouseId: warehouses[0]?.id ?? '',
                    expectedDeliveryDate: '',
                    notes: '',
                    items: [
                      {
                        productId: defaultProd?.id ?? '',
                        orderedQty: 10,
                        unitPrice: defaultProd?.purchasePrice ?? 100,
                      },
                    ],
                  });
                  setModalOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t.common.add}</span>
              </Button>
            )}
          </div>
        }
      />

      <DataTable data={rows} columns={columns} loading={loading} />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.nav.purchaseOrders} size="lg">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t.ops.supplier}>
              <Select
                value={form.supplierId}
                onChange={(v) => setForm({ ...form, supplierId: v })}
                options={suppliers.map((s) => ({
                  value: s.id,
                  label: locale === 'ar' ? s.nameAr : s.name,
                }))}
              />
            </Field>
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
            <Field label={t.ops.expectedDate}>
              <input
                type="date"
                value={form.expectedDeliveryDate}
                onChange={(e) => setForm({ ...form, expectedDeliveryDate: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>

          <div className="space-y-2 border border-slate-200 rounded-md p-3 bg-slate-50">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#142A43]">{t.ops.addLine}</span>
              <Button
                type="button"
                size="xs"
                variant="secondary"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [
                      ...form.items,
                      {
                        productId: products[0]?.id ?? '',
                        orderedQty: 1,
                        unitPrice: products[0]?.purchasePrice ?? 0,
                      },
                    ],
                  })
                }
              >
                <Plus className="w-3 h-3" />
                <span>{t.ops.addLine}</span>
              </Button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6">
                  <Select
                    size="sm"
                    value={item.productId}
                    onChange={(pid) => {
                      const prod = products.find((p) => p.id === pid);
                      const next = [...form.items];
                      next[idx] = {
                        ...next[idx],
                        productId: pid,
                        unitPrice: prod?.purchasePrice ?? next[idx].unitPrice,
                      };
                      setForm({ ...form, items: next });
                    }}
                    options={products.map((p) => ({
                      value: p.id,
                      label: `${p.sku} — ${locale === 'ar' ? p.nameAr : p.name}`,
                    }))}
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    min={1}
                    required
                    value={item.orderedQty}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], orderedQty: Number(e.target.value) || 1 };
                      setForm({ ...form, items: next });
                    }}
                    className={inputClass}
                    placeholder={t.ops.qty}
                  />
                </div>
                <div className="col-span-3">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={item.unitPrice}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], unitPrice: Number(e.target.value) || 0 };
                      setForm({ ...form, items: next });
                    }}
                    className={inputClass}
                    placeholder={t.ops.unitCost}
                  />
                </div>
                <div className="col-span-1 text-end">
                  {form.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })
                      }
                      className="text-rose-600 text-xs hover:underline cursor-pointer"
                    >
                      ×
                    </button>
                  )}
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
