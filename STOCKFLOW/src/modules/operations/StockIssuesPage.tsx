import type { ColumnDef } from '@tanstack/react-table';
import { Barcode, Check, CheckCircle2, Plus, RotateCcw, Send, XCircle } from 'lucide-react';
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
import type { StockIssue } from '../../types/domain';

export function StockIssuesPage() {
  const { t, locale } = useT();
  const { products, warehouses, locations, refreshInventoryAndMovements } = useInventoryStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const addToast = useUiStore((s) => s.addToast);

  const [rows, setRows] = useState<StockIssue[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [scanCode, setScanCode] = useState('');

  const [form, setForm] = useState({
    warehouseId: '',
    reason: 'Sales order dispatch',
    recipient: '',
    items: [{ productId: '', locationId: '', requestedQty: 1 }],
  });

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stockflowApi.listStockIssues();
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

  const handleBarcodeScan = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const code = scanCode.trim().toLowerCase();
    if (!code) return;
    const match = products.find(
      (p) => p.barcode.toLowerCase() === code || p.sku.toLowerCase() === code
    );
    if (!match) {
      addToast({ type: 'error', title: t.ops.scanNotFound });
      return;
    }
    const defaultLoc = locations.find((l) => l.warehouseId === form.warehouseId)?.id ?? '';
    const idx = form.items.findIndex((i) => i.productId === match.id);
    if (idx >= 0) {
      const next = [...form.items];
      next[idx] = { ...next[idx], requestedQty: next[idx].requestedQty + 1 };
      setForm({ ...form, items: next });
    } else {
      setForm({
        ...form,
        items: [
          ...form.items.filter((i) => Boolean(i.productId)),
          { productId: match.id, locationId: defaultLoc, requestedQty: 1 },
        ],
      });
    }
    setScanCode('');
    addToast({ type: 'success', title: `${t.ops.scanAdded}: ${match.sku}` });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await stockflowApi.createStockIssue(form);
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

  const columns: ColumnDef<StockIssue, unknown>[] = [
    { accessorKey: 'issueNumber', header: t.ops.issueNumber },
    {
      id: 'warehouse',
      header: t.ops.warehouse,
      cell: ({ row }) => {
        const obj = refObj(row.original.warehouseId);
        return obj ? String(obj.code ?? obj.name) : refId(row.original.warehouseId);
      },
    },
    { accessorKey: 'reason', header: t.ops.reason },
    { accessorKey: 'recipient', header: t.ops.recipient },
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
              : ['cancelled', 'reversed'].includes(row.original.status)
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
          {row.original.status === 'draft' && hasPermission('issues.manage') && (
            <Button
              size="xs"
              variant="secondary"
              onClick={() => void runAction(() => stockflowApi.submitStockIssue(row.original.id), t.ops.submit)}
            >
              <Send className="w-3 h-3" />
              <span>{t.ops.submit}</span>
            </Button>
          )}
          {['draft', 'pending_approval'].includes(row.original.status) && hasPermission('issues.approve') && (
            <Button
              size="xs"
              onClick={() => void runAction(() => stockflowApi.approveStockIssue(row.original.id), t.ops.approve)}
            >
              <Check className="w-3 h-3" />
              <span>{t.ops.approve}</span>
            </Button>
          )}
          {['approved', 'ready_for_dispatch', 'picking'].includes(row.original.status) &&
            hasPermission('issues.manage') && (
              <Button
                size="xs"
                onClick={() => void runAction(() => stockflowApi.postStockIssue(row.original.id), t.ops.post)}
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>{t.ops.post}</span>
              </Button>
            )}
          {row.original.status === 'posted' && hasPermission('issues.approve') && (
            <Button
              size="xs"
              variant="danger"
              onClick={() =>
                void runAction(
                  () => stockflowApi.reverseStockIssue(row.original.id, 'Operator reversal'),
                  t.ops.reverse
                )
              }
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t.ops.reverse}</span>
            </Button>
          )}
          {!['posted', 'cancelled', 'reversed'].includes(row.original.status) &&
            hasPermission('issues.manage') && (
              <Button
                size="xs"
                variant="danger"
                onClick={() =>
                  void runAction(() => stockflowApi.cancelStockIssue(row.original.id), t.ops.cancelDoc)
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
        title={t.nav.stockIssues}
        subtitle={locale === 'ar' ? 'إصدار أذون الصرف مع الحجز التلقائي والخصم الفعلي من الرصيد.' : 'Create outbound dispatch orders with auto-reservation and FIFO/FEFO ledger posting.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.stockIssues }]}
        actions={
          hasPermission('issues.manage') ? (
            <Button
              size="sm"
              onClick={() => {
                const whId = warehouses[0]?.id ?? '';
                const locId = locations.find((l) => l.warehouseId === whId)?.id ?? '';
                setForm({
                  warehouseId: whId,
                  reason: 'Sales order dispatch',
                  recipient: '',
                  items: [{ productId: products[0]?.id ?? '', locationId: locId, requestedQty: 1 }],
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.nav.stockIssues} size="lg">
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
            <Field label={t.ops.reason}>
              <input required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={inputClass} />
            </Field>
            <Field label={t.ops.recipient}>
              <input value={form.recipient} onChange={(e) => setForm({ ...form, recipient: e.target.value })} className={inputClass} />
            </Field>
          </div>

          <div className="flex items-center gap-2 p-2.5 rounded-md bg-[#142A43]/5 border border-[#142A43]/15">
            <Barcode className="w-4 h-4 text-[#142A43] shrink-0" />
            <input
              type="text"
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value)}
              onKeyDown={handleBarcodeScan}
              placeholder={t.ops.barcodeScanPlaceholder}
              className="w-full bg-transparent text-xs outline-none text-[#142A43]"
            />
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
                <div className="col-span-1 text-end">
                  {form.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                      className="text-rose-600 text-xs cursor-pointer"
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
