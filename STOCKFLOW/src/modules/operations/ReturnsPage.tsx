import type { ColumnDef } from '@tanstack/react-table';
import { Check, CheckCircle2, ClipboardCheck, Plus, Send, XCircle } from 'lucide-react';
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
import type { ReturnDocument } from '../../types/domain';

export function ReturnsPage() {
  const { t, locale } = useT();
  const { products, warehouses, locations, refreshInventoryAndMovements } = useInventoryStore();
  const canManage = useAuthStore((s) => s.hasPermission('returns.manage'));
  const addToast = useUiStore((s) => s.addToast);

  const [rows, setRows] = useState<ReturnDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [inspectDoc, setInspectDoc] = useState<ReturnDocument | null>(null);
  const [inspectState, setInspectState] = useState<
    Record<string, { condition: 'good' | 'damaged' | 'quarantined' | 'rejected'; restockApproved: boolean }>
  >({});

  const [form, setForm] = useState({
    returnType: 'customer_return' as ReturnDocument['returnType'],
    warehouseId: '',
    originalReference: '',
    reason: '',
    items: [{ productId: '', locationId: '', quantity: 1 }],
  });

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stockflowApi.listReturns();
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
      await stockflowApi.createReturn(form);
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

  const openInspectModal = (doc: ReturnDocument) => {
    const map: Record<
      string,
      { condition: 'good' | 'damaged' | 'quarantined' | 'rejected'; restockApproved: boolean }
    > = {};
    for (const i of doc.items) {
      map[i.id] = {
        condition: i.condition === 'under_inspection' ? 'good' : i.condition,
        restockApproved: i.condition === 'good' ? i.restockApproved : true,
      };
    }
    setInspectState(map);
    setInspectDoc(doc);
  };

  const handleSaveInspect = async () => {
    if (!inspectDoc) return;
    try {
      await stockflowApi.inspectReturn(
        inspectDoc.id,
        inspectDoc.items.map((i) => ({
          itemId: i.id,
          condition: inspectState[i.id]?.condition ?? 'good',
          restockApproved: inspectState[i.id]?.restockApproved ?? false,
        }))
      );
      await loadRows();
      setInspectDoc(null);
      addToast({ type: 'success', title: t.ops.inspect });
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

  const columns: ColumnDef<ReturnDocument, unknown>[] = [
    { accessorKey: 'returnNumber', header: t.ops.returnNumber },
    { accessorKey: 'returnType', header: t.ops.returnType },
    {
      id: 'warehouse',
      header: t.ops.warehouse,
      cell: ({ row }) => {
        const obj = refObj(row.original.warehouseId);
        return obj ? String(obj.code ?? obj.name) : refId(row.original.warehouseId);
      },
    },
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
              : ['rejected', 'cancelled'].includes(row.original.status)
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
          {row.original.status === 'draft' && canManage && (
            <Button
              size="xs"
              variant="secondary"
              onClick={() => void runAction(() => stockflowApi.submitReturn(row.original.id), t.ops.submit)}
            >
              <Send className="w-3 h-3" />
              <span>{t.ops.submit}</span>
            </Button>
          )}
          {['submitted', 'under_inspection'].includes(row.original.status) && canManage && (
            <>
              <Button size="xs" variant="secondary" onClick={() => openInspectModal(row.original)}>
                <ClipboardCheck className="w-3 h-3" />
                <span>{t.ops.inspect}</span>
              </Button>
              <Button
                size="xs"
                onClick={() =>
                  void runAction(() => stockflowApi.decideReturn(row.original.id, 'approved'), t.ops.approve)
                }
              >
                <Check className="w-3 h-3" />
                <span>{t.ops.approve}</span>
              </Button>
            </>
          )}
          {row.original.status === 'approved' && canManage && (
            <Button
              size="xs"
              onClick={() => void runAction(() => stockflowApi.postReturn(row.original.id), t.ops.post)}
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>{t.ops.post}</span>
            </Button>
          )}
          {!['posted', 'cancelled'].includes(row.original.status) && canManage && (
            <Button
              size="xs"
              variant="danger"
              onClick={() => void runAction(() => stockflowApi.cancelReturn(row.original.id), t.ops.cancelDoc)}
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
        title={t.nav.returns}
        subtitle={locale === 'ar' ? 'إدارة مرتجعات العملاء والموردين وفحص الحالة قبل إعادة الإضافة للمخزون.' : 'Customer and supplier return authorizations with condition inspection prior to restocking.'}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.returns }]}
        actions={
          canManage ? (
            <Button
              size="sm"
              onClick={() => {
                const whId = warehouses[0]?.id ?? '';
                const locId = locations.find((l) => l.warehouseId === whId)?.id ?? '';
                setForm({
                  returnType: 'customer_return',
                  warehouseId: whId,
                  originalReference: '',
                  reason: '',
                  items: [{ productId: products[0]?.id ?? '', locationId: locId, quantity: 1 }],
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

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title={t.nav.returns} size="lg">
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={t.ops.returnType}>
              <Select
                searchable={false}
                value={form.returnType}
                onChange={(v) => setForm({ ...form, returnType: v as ReturnDocument['returnType'] })}
                options={[
                  { value: 'customer_return', label: 'Customer Return' },
                  { value: 'supplier_return', label: 'Supplier Return' },
                  { value: 'internal_return', label: 'Internal Return' },
                ]}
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
                    min={1}
                    required
                    value={item.quantity}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx] = { ...next[idx], quantity: Number(e.target.value) || 1 };
                      setForm({ ...form, items: next });
                    }}
                    className={inputClass}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(inspectDoc)} onClose={() => setInspectDoc(null)} title={t.ops.inspect} size="lg">
        {inspectDoc && (
          <div className="space-y-3">
            {inspectDoc.items.map((i) => {
              const st = inspectState[i.id] ?? { condition: 'good', restockApproved: true };
              const pObj = refObj(i.productId);
              return (
                <div key={i.id} className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center p-2.5 border border-slate-200 rounded-md">
                  <div className="text-xs font-medium text-[#142A43]">
                    {pObj ? String(pObj.name) : refId(i.productId)} ({i.quantity})
                  </div>
                  <Select
                    size="sm"
                    searchable={false}
                    value={st.condition}
                    onChange={(v) =>
                      setInspectState({
                        ...inspectState,
                        [i.id]: {
                          condition: v as 'good' | 'damaged' | 'quarantined' | 'rejected',
                          restockApproved: v === 'good' ? st.restockApproved : false,
                        },
                      })
                    }
                    options={[
                      { value: 'good', label: 'Good (Sellable)' },
                      { value: 'damaged', label: 'Damaged' },
                      { value: 'quarantined', label: 'Quarantined' },
                      { value: 'rejected', label: 'Rejected' },
                    ]}
                  />
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      disabled={st.condition !== 'good'}
                      checked={st.condition === 'good' && st.restockApproved}
                      onChange={(e) =>
                        setInspectState({
                          ...inspectState,
                          [i.id]: { ...st, restockApproved: e.target.checked },
                        })
                      }
                      className="h-4 w-4 accent-[#142A43]"
                    />
                    <span>{t.ops.restockApproved}</span>
                  </label>
                </div>
              );
            })}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="secondary" onClick={() => setInspectDoc(null)}>
                {t.common.cancel}
              </Button>
              <Button type="button" onClick={() => void handleSaveInspect()}>
                {t.common.save}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
