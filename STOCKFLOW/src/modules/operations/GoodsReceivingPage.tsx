import type { ColumnDef } from '@tanstack/react-table';
import { Barcode, CheckCircle2, ClipboardCheck, Plus, XCircle } from 'lucide-react';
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
import type { GoodsReceipt, PurchaseOrder } from '../../types/domain';

export function GoodsReceivingPage() {
  const { t, locale } = useT();
  const { products, suppliers, warehouses, locations, refreshInventoryAndMovements } =
    useInventoryStore();
  const canManage = useAuthStore((s) => s.hasPermission('receiving.manage'));
  const addToast = useUiStore((s) => s.addToast);

  const [rows, setRows] = useState<GoodsReceipt[]>([]);
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [scanCode, setScanCode] = useState('');

  const [form, setForm] = useState({
    purchaseOrderId: '',
    supplierId: '',
    warehouseId: '',
    notes: '',
    items: [{ productId: '', locationId: '', receivedQty: 1, unitCost: 0, batchNumber: '' }],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [grnRes, poRes] = await Promise.all([
        stockflowApi.listGoodsReceipts(),
        stockflowApi.listPurchaseOrders(),
      ]);
      setRows(grnRes.data);
      setPos(poRes.data.filter((p) => ['approved', 'partially_received'].includes(p.status)));
    } catch {
      // keep state
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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
    const defaultLoc =
      locations.find((l) => l.warehouseId === form.warehouseId)?.id ?? '';
    const existingIdx = form.items.findIndex((i) => i.productId === match.id);
    if (existingIdx >= 0) {
      const next = [...form.items];
      next[existingIdx] = {
        ...next[existingIdx],
        receivedQty: next[existingIdx].receivedQty + 1,
      };
      setForm({ ...form, items: next });
    } else {
      setForm({
        ...form,
        items: [
          ...form.items.filter((i) => Boolean(i.productId)),
          {
            productId: match.id,
            locationId: defaultLoc,
            receivedQty: 1,
            unitCost: match.purchasePrice,
            batchNumber: '',
          },
        ],
      });
    }
    setScanCode('');
    addToast({ type: 'success', title: `${t.ops.scanAdded}: ${match.sku}` });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await stockflowApi.createGoodsReceipt({
        purchaseOrderId: form.purchaseOrderId || undefined,
        supplierId: form.supplierId || undefined,
        warehouseId: form.warehouseId,
        notes: form.notes,
        items: form.items.map((i) => ({
          ...i,
          batchNumber: i.batchNumber || undefined,
        })),
      });
      await loadData();
      setModalOpen(false);
      addToast({ type: 'success', title: t.common.save });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Create failed',
      });
    }
  };

  const runAction = async (fn: () => Promise<unknown>, title: string) => {
    try {
      await fn();
      await Promise.all([loadData(), refreshInventoryAndMovements()]);
      addToast({ type: 'success', title });
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Action failed',
      });
    }
  };

  const whLocations = locations.filter((l) => l.warehouseId === form.warehouseId);

  const columns: ColumnDef<GoodsReceipt, unknown>[] = [
    { accessorKey: 'receiptNumber', header: t.ops.grnNumber },
    {
      id: 'po',
      header: t.ops.poNumber,
      cell: ({ row }) => {
        const obj = refObj(row.original.purchaseOrderId);
        return obj ? String(obj.poNumber ?? '-') : '-';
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
      accessorKey: 'receivedDate',
      header: t.admin.timestamp,
      cell: ({ row }) =>
        row.original.receivedDate ? formatDate(row.original.receivedDate, locale) : '-',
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
          {['draft', 'submitted', 'under_inspection'].includes(row.original.status) && canManage && (
            <Button
              size="xs"
              variant="secondary"
              onClick={() =>
                void runAction(
                  () => stockflowApi.inspectGoodsReceipt(row.original.id, {}),
                  t.ops.inspect
                )
              }
            >
              <ClipboardCheck className="w-3 h-3" />
              <span>{t.ops.inspect}</span>
            </Button>
          )}
          {row.original.status === 'approved' && canManage && (
            <Button
              size="xs"
              onClick={() =>
                void runAction(
                  () => stockflowApi.postGoodsReceipt(row.original.id),
                  t.ops.post
                )
              }
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>{t.ops.post}</span>
            </Button>
          )}
          {!['posted', 'cancelled'].includes(row.original.status) && canManage && (
            <Button
              size="xs"
              variant="danger"
              onClick={() =>
                void runAction(
                  () => stockflowApi.cancelGoodsReceipt(row.original.id),
                  t.ops.cancelDoc
                )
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
        title={t.nav.goodsReceiving}
        subtitle={locale === 'ar' ? 'استلام المشتريات وفحص الجودة وترحيل الأرصدة مع قراءة الباركود.' : 'Receive supplier shipments with barcode scanning, QC inspection, and ledger posting.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.goodsReceiving }]}
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => {
                const whId = warehouses[0]?.id ?? '';
                const locId = locations.find((l) => l.warehouseId === whId)?.id ?? '';
                setForm({
                  purchaseOrderId: '',
                  supplierId: suppliers[0]?.id ?? '',
                  warehouseId: whId,
                  notes: '',
                  items: [
                    {
                      productId: products[0]?.id ?? '',
                      locationId: locId,
                      receivedQty: 1,
                      unitCost: products[0]?.purchasePrice ?? 0,
                      batchNumber: '',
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t.nav.goodsReceiving} size="lg">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t.ops.poNumber}>
              <Select
                searchable={false}
                value={form.purchaseOrderId}
                onChange={(poId) => {
                  const po = pos.find((p) => p.id === poId);
                  if (!po) {
                    setForm({ ...form, purchaseOrderId: '' });
                    return;
                  }
                  const whId = refId(po.warehouseId);
                  const locId = locations.find((l) => l.warehouseId === whId)?.id ?? '';
                  const mappedItems = (po.items ?? [])
                    .filter((i) => i.orderedQty - i.receivedQty > 0)
                    .map((i) => ({
                      productId: refId(i.productId),
                      locationId: locId,
                      receivedQty: i.orderedQty - i.receivedQty,
                      unitCost: i.unitPrice,
                      batchNumber: '',
                    }));
                  setForm({
                    ...form,
                    purchaseOrderId: poId,
                    supplierId: refId(po.supplierId),
                    warehouseId: whId,
                    items: mappedItems.length ? mappedItems : form.items,
                  });
                }}
                options={[
                  { value: '', label: locale === 'ar' ? 'استلام مباشر بدون أمر شراء' : 'Direct Receipt (No PO)' },
                  ...pos.map((p) => ({ value: p.id, label: p.poNumber })),
                ]}
              />
            </Field>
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
                <div className="col-span-4">
                  <Select
                    size="sm"
                    value={item.productId}
                    onChange={(pid) => {
                      const next = [...form.items];
                      const p = products.find((x) => x.id === pid);
                      next[idx] = { ...next[idx], productId: pid, unitCost: p?.purchasePrice ?? 0 };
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
                    value={item.receivedQty}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], receivedQty: Number(e.target.value) || 1 };
                      setForm({ ...form, items: next });
                    }}
                    className={inputClass}
                    placeholder={t.ops.qty}
                  />
                </div>
                <div className="col-span-2">
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={item.unitCost}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], unitCost: Number(e.target.value) || 0 };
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
