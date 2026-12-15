import type { ColumnDef } from '@tanstack/react-table';
import { Barcode, CheckCircle2, ClipboardList, Plus, RotateCw, Send } from 'lucide-react';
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
import type { StockCount } from '../../types/domain';

export function StocktakingPage() {
  const { t, locale } = useT();
  const { products, warehouses, refreshInventoryAndMovements } = useInventoryStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const addToast = useUiStore((s) => s.addToast);

  const [rows, setRows] = useState<StockCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [activeCount, setActiveCount] = useState<StockCount | null>(null);
  const [physicalMap, setPhysicalMap] = useState<Record<string, number>>({});
  const [scanCode, setScanCode] = useState('');

  const [form, setForm] = useState({
    countType: 'cycle' as StockCount['countType'],
    warehouseId: '',
    blindCounting: true,
    notes: '',
  });

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stockflowApi.listStockCounts();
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

  const openCountingSheet = (doc: StockCount) => {
    const initial: Record<string, number> = {};
    for (const item of doc.items) {
      initial[item.id] = item.physicalQty ?? 0;
    }
    setPhysicalMap(initial);
    setActiveCount(doc);
  };

  const handleBarcodeIncrement = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || !activeCount) return;
    e.preventDefault();
    const code = scanCode.trim().toLowerCase();
    if (!code) return;
    const matchProd = products.find(
      (p) => p.barcode.toLowerCase() === code || p.sku.toLowerCase() === code
    );
    const targetItem = activeCount.items.find(
      (i) => refId(i.productId) === matchProd?.id
    );
    if (!targetItem) {
      addToast({ type: 'error', title: t.ops.scanNotFound });
      return;
    }
    setPhysicalMap((m) => ({
      ...m,
      [targetItem.id]: (m[targetItem.id] ?? 0) + 1,
    }));
    setScanCode('');
    addToast({ type: 'success', title: `${t.ops.scanAdded}: ${matchProd?.sku}` });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await stockflowApi.createStockCount(form);
      await loadRows();
      setCreateOpen(false);
      addToast({ type: 'success', title: t.common.save });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Failed',
      });
    }
  };

  const handleSaveCounts = async () => {
    if (!activeCount) return;
    try {
      await stockflowApi.recordPhysicalCounts(
        activeCount.id,
        activeCount.items.map((item) => ({
          itemId: item.id,
          physicalQty: physicalMap[item.id] ?? 0,
        }))
      );
      await loadRows();
      setActiveCount(null);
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

  const columns: ColumnDef<StockCount, unknown>[] = [
    { accessorKey: 'countNumber', header: t.ops.countNumber },
    {
      id: 'warehouse',
      header: t.ops.warehouse,
      cell: ({ row }) => {
        const obj = refObj(row.original.warehouseId);
        return obj ? String(obj.code ?? obj.name) : refId(row.original.warehouseId);
      },
    },
    { accessorKey: 'countType', header: t.ops.countType },
    {
      accessorKey: 'blindCounting',
      header: locale === 'ar' ? 'جرد أعمى' : 'Blind',
      cell: ({ row }) => (
        <Badge tone={row.original.blindCounting ? 'navy' : 'neutral'}>
          {row.original.blindCounting ? 'Blind' : 'Open'}
        </Badge>
      ),
    },
    {
      accessorKey: 'snapshotAt',
      header: t.admin.timestamp,
      cell: ({ row }) => formatDateTime(row.original.snapshotAt, locale),
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge
          tone={
            row.original.status === 'posted'
              ? 'success'
              : row.original.status === 'recount'
                ? 'warning'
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
          {['draft', 'in_progress', 'recount'].includes(row.original.status) &&
            hasPermission('stocktaking.manage') && (
              <>
                <Button size="xs" variant="secondary" onClick={() => openCountingSheet(row.original)}>
                  <ClipboardList className="w-3 h-3" />
                  <span>{t.ops.physicalQty}</span>
                </Button>
                <Button
                  size="xs"
                  onClick={() =>
                    void runAction(() => stockflowApi.submitStockCount(row.original.id), t.ops.submit)
                  }
                >
                  <Send className="w-3 h-3" />
                  <span>{t.ops.submit}</span>
                </Button>
              </>
            )}
          {['submitted', 'under_review'].includes(row.original.status) &&
            hasPermission('stocktaking.approve') && (
              <>
                <Button
                  size="xs"
                  variant="secondary"
                  onClick={() =>
                    void runAction(() => stockflowApi.requestRecount(row.original.id), t.ops.recount)
                  }
                >
                  <RotateCw className="w-3 h-3" />
                  <span>{t.ops.recount}</span>
                </Button>
                <Button
                  size="xs"
                  onClick={() =>
                    void runAction(
                      () => stockflowApi.reconcileStockCount(row.original.id, 'Approved variance'),
                      t.ops.reconcile
                    )
                  }
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{t.ops.reconcile}</span>
                </Button>
              </>
            )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.nav.stocktaking}
        subtitle={locale === 'ar' ? 'جلسات الجرد الكلي والدوري والجرد الأعمى ومطابقة الفروقات.' : 'Full and cycle inventory counts with blind-counting support and automatic reconciliation.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.stocktaking }]}
        actions={
          hasPermission('stocktaking.manage') ? (
            <Button
              size="sm"
              onClick={() => {
                setForm({
                  countType: 'cycle',
                  warehouseId: warehouses[0]?.id ?? '',
                  blindCounting: true,
                  notes: '',
                });
                setCreateOpen(true);
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.common.add}</span>
            </Button>
          ) : undefined
        }
      />

      <DataTable data={rows} columns={columns} loading={loading} />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={t.nav.stocktaking}>
        <form onSubmit={handleCreate} className="space-y-3">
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
          <Field label={t.ops.countType}>
            <Select
              searchable={false}
              value={form.countType}
              onChange={(v) => setForm({ ...form, countType: v as StockCount['countType'] })}
              options={[
                { value: 'cycle', label: 'Cycle Count' },
                { value: 'full', label: 'Full Count' },
                { value: 'warehouse', label: 'Warehouse Count' },
              ]}
            />
          </Field>
          <label className="flex items-center gap-2 text-xs p-2.5 border border-slate-200 rounded cursor-pointer">
            <input
              type="checkbox"
              checked={form.blindCounting}
              onChange={(e) => setForm({ ...form, blindCounting: e.target.checked })}
              className="h-4 w-4 accent-[#142A43]"
            />
            <span>{t.ops.blindCounting}</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(activeCount)}
        onClose={() => setActiveCount(null)}
        title={activeCount ? `${activeCount.countNumber}` : ''}
        size="lg"
      >
        {activeCount && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 p-2.5 rounded-md bg-[#142A43]/5 border border-[#142A43]/15">
              <Barcode className="w-4 h-4 text-[#142A43] shrink-0" />
              <input
                type="text"
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value)}
                onKeyDown={handleBarcodeIncrement}
                placeholder={t.ops.barcodeScanPlaceholder}
                className="w-full bg-transparent text-xs outline-none text-[#142A43]"
              />
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-xs text-start">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="p-2 text-start">{t.products.productName}</th>
                    <th className="p-2 text-start">{t.ops.location}</th>
                    {activeCount.items[0]?.systemQty !== undefined && (
                      <th className="p-2 text-start">{t.ops.systemQty}</th>
                    )}
                    <th className="p-2 text-start">{t.ops.physicalQty}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeCount.items.map((item) => {
                    const pObj = refObj(item.productId);
                    const lObj = refObj(item.locationId);
                    return (
                      <tr key={item.id}>
                        <td className="p-2 font-medium text-[#142A43]">
                          {pObj
                            ? `${String(pObj.sku ?? '')} — ${locale === 'ar' ? String(pObj.nameAr ?? pObj.name) : String(pObj.name)}`
                            : refId(item.productId)}
                        </td>
                        <td className="p-2 text-slate-600">
                          {lObj ? String(lObj.fullPath ?? lObj.code) : refId(item.locationId)}
                        </td>
                        {item.systemQty !== undefined && (
                          <td className="p-2 tabular-nums">{formatNumber(item.systemQty, locale)}</td>
                        )}
                        <td className="p-2 w-32">
                          <input
                            type="number"
                            min={0}
                            value={physicalMap[item.id] ?? 0}
                            onChange={(e) =>
                              setPhysicalMap({
                                ...physicalMap,
                                [item.id]: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className={inputClass}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setActiveCount(null)}>
                {t.common.cancel}
              </Button>
              <Button type="button" onClick={() => void handleSaveCounts()}>
                {t.common.save}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
