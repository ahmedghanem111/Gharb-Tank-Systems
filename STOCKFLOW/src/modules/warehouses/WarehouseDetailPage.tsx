import { zodResolver } from '@hookform/resolvers/zod';
import type { ColumnDef } from '@tanstack/react-table';
import { ArrowLeft, Boxes, Edit, MapPin, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { z } from 'zod';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { DataTable } from '../../components/ui/DataTable';
import { Drawer } from '../../components/ui/Drawer';
import { EmptyState } from '../../components/ui/EmptyState';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { Select } from '../../components/ui/Select';
import { formatNumber } from '../../i18n/formatters';
import { useAuthStore } from '../../stores/useAuthStore';
import { computeAvailableQty, useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { WarehouseLocation } from '../../types/domain';

const locationSchema = z.object({
  level: z.enum(['zone', 'rack', 'shelf', 'bin']),
  parentId: z.string(),
  code: z.string().min(1, 'Code is required'),
  name: z.string().min(2, 'Location name is required'),
  locationType: z.enum([
    'receiving',
    'bulk_storage',
    'picking',
    'cold_storage',
    'quarantine',
    'dispatch',
  ]),
  capacityUnits: z.coerce.number().int().min(1),
  status: z.enum(['active', 'blocked']),
});

type LocationForm = z.infer<typeof locationSchema>;

export function WarehouseDetailPage() {
  const { id } = useParams();
  const { t, locale } = useT();
  const {
    warehouses,
    locations,
    stockBalances,
    products,
    createLocation,
    updateLocation,
    assignProductToLocation,
  } = useInventoryStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const currentUser = useAuthStore((s) => s.getCurrentUser());
  const addToast = useUiStore((s) => s.addToast);

  const warehouse = warehouses.find((w) => w.id === id);
  const [levelFilter, setLevelFilter] = useState<string>('all');
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [editingLoc, setEditingLoc] = useState<WarehouseLocation | null>(null);
  const [inspectLoc, setInspectLoc] = useState<WarehouseLocation | null>(null);
  const [assignProductId, setAssignProductId] = useState<string>('');

  const form = useForm<LocationForm>({
    resolver: zodResolver(locationSchema) as never,
    defaultValues: {
      level: 'bin',
      parentId: '',
      code: '',
      name: '',
      locationType: 'picking',
      capacityUnits: 250,
      status: 'active',
    },
  });

  const whLocations = useMemo(
    () =>
      locations.filter(
        (l) => l.warehouseId === id && (levelFilter === 'all' || l.level === levelFilter)
      ),
    [locations, id, levelFilter]
  );

  const allWhLocations = useMemo(
    () => locations.filter((l) => l.warehouseId === id),
    [locations, id]
  );

  if (!warehouse) {
    return (
      <Card>
        <EmptyState
          title="Warehouse not found"
          action={
            <Link to="/warehouses">
              <Button variant="outline">{t.common.back}</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const openModal = (loc: WarehouseLocation | null) => {
    setEditingLoc(loc);
    if (loc) {
      form.reset({
        level: loc.level,
        parentId: loc.parentId ?? '',
        code: loc.code,
        name: loc.name,
        locationType: loc.locationType,
        capacityUnits: loc.capacityUnits,
        status: loc.status,
      });
    } else {
      form.reset({
        level: 'bin',
        parentId: allWhLocations[0]?.id ?? '',
        code: 'B-02',
        name: '',
        locationType: 'picking',
        capacityUnits: 250,
        status: 'active',
      });
    }
    setLocModalOpen(true);
  };

  const onSubmit = (values: LocationForm) => {
    if (editingLoc) {
      updateLocation(
        editingLoc.id,
        {
          name: values.name,
          locationType: values.locationType,
          capacityUnits: values.capacityUnits,
          status: values.status,
        },
        currentUser.fullName
      );
      addToast({ type: 'success', title: 'Location updated' });
    } else {
      createLocation(
        {
          warehouseId: warehouse.id,
          parentId: values.parentId || null,
          level: values.level,
          code: values.code.toUpperCase(),
          name: values.name,
          locationType: values.locationType,
          capacityUnits: values.capacityUnits,
          status: values.status,
        },
        currentUser.fullName
      );
      addToast({ type: 'success', title: 'Storage location created' });
    }
    setLocModalOpen(false);
  };

  const columns: ColumnDef<WarehouseLocation, unknown>[] = [
    {
      accessorKey: 'fullPath',
      header: t.warehouses.locationPath,
      cell: ({ row }) => (
        <span className="font-mono font-semibold text-[#142A43]">{row.original.fullPath}</span>
      ),
    },
    {
      accessorKey: 'level',
      header: t.warehouses.level,
      cell: ({ row }) => <Badge tone="navy">{t.enums.locationLevels[row.original.level]}</Badge>,
    },
    {
      accessorKey: 'name',
      header: t.common.name,
      cell: ({ row }) => <span className="font-medium text-slate-800">{row.original.name}</span>,
    },
    {
      accessorKey: 'locationType',
      header: t.warehouses.locationType,
      cell: ({ row }) => (
        <Badge tone="info">{t.enums.locationTypes[row.original.locationType]}</Badge>
      ),
    },
    {
      id: 'occupancy',
      header: t.warehouses.occupancy,
      accessorFn: (row) => row.occupiedUnits,
      cell: ({ row }) => {
        const pct = Math.min(
          100,
          Math.round((row.original.occupiedUnits / row.original.capacityUnits) * 100)
        );
        return (
          <div className="w-32">
            <div className="flex justify-between text-[11px] tabular-nums mb-0.5">
              <span>{formatNumber(row.original.occupiedUnits, locale)}</span>
              <span className="text-slate-400">/ {formatNumber(row.original.capacityUnits, locale)}</span>
            </div>
            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-[#1F4263]" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'status',
      header: t.common.status,
      cell: ({ row }) => (
        <Badge tone={row.original.status === 'active' ? 'success' : 'danger'}>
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
          <Button
            variant="outline"
            size="xs"
            icon={<Boxes className="w-3 h-3" />}
            onClick={() => {
              setInspectLoc(row.original);
              setAssignProductId(products[0]?.id ?? '');
            }}
          >
            {t.warehouses.stockBtn}
          </Button>
          {hasPermission('locations.manage') && (
            <button
              type="button"
              onClick={() => openModal(row.original)}
              className="p-1.5 rounded text-slate-500 hover:text-[#142A43] hover:bg-slate-100 cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      ),
    },
  ];

  const locationBalances = inspectLoc
    ? stockBalances.filter((b) => b.locationId === inspectLoc.id)
    : [];

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${warehouse.code} — ${locale === 'ar' ? warehouse.nameAr : warehouse.name}`}
        subtitle={`${warehouse.address} · ${t.warehouses.hierarchyHint}`}
        breadcrumbs={[
          { label: t.nav.dashboard, to: '/' },
          { label: t.nav.warehouses, to: '/warehouses' },
          { label: warehouse.code },
        ]}
        actions={
          <>
            <Link to="/warehouses">
              <Button variant="outline" icon={<ArrowLeft className="w-3.5 h-3.5" />}>
                {t.common.back}
              </Button>
            </Link>
            {hasPermission('locations.manage') && (
              <Button icon={<Plus className="w-3.5 h-3.5" />} onClick={() => openModal(null)}>
                {t.warehouses.newLocation}
              </Button>
            )}
          </>
        }
      />

      {/* Warehouse Summary Strip */}
      <Card padding="sm">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-400">{t.warehouses.branch}</span>
            <div className="font-semibold text-[#142A43] mt-0.5">{warehouse.branchName}</div>
          </div>
          <div>
            <span className="text-slate-400">{t.warehouses.manager}</span>
            <div className="font-semibold text-[#142A43] mt-0.5">{warehouse.managerName}</div>
          </div>
          <div>
            <span className="text-slate-400">{t.warehouses.contact}</span>
            <div className="text-slate-700 mt-0.5">{warehouse.phone}</div>
          </div>
          <div>
            <span className="text-slate-400">{t.warehouses.capacity}</span>
            <div className="font-semibold text-[#142A43] mt-0.5 tabular-nums">
              {formatNumber(warehouse.capacityUnits, locale)} {t.common.units}
            </div>
          </div>
        </div>
      </Card>

      {/* Locations Table */}
      <DataTable
        data={whLocations}
        columns={columns}
        searchPlaceholder={t.warehouses.searchLocations}
        onRowClick={(loc) => {
          setInspectLoc(loc);
          setAssignProductId(products[0]?.id ?? '');
        }}
        toolbarExtra={
          <Select
            className="w-48"
            searchable={false}
            value={levelFilter}
            onChange={setLevelFilter}
            options={[
              { value: 'all', label: t.warehouses.allLevels },
              { value: 'zone', label: t.enums.locationLevels.zone },
              { value: 'rack', label: t.enums.locationLevels.rack },
              { value: 'shelf', label: t.enums.locationLevels.shelf },
              { value: 'bin', label: t.enums.locationLevels.bin },
            ]}
          />
        }
      />

      {/* Create / Edit Location Modal */}
      <Modal
        open={locModalOpen}
        onClose={() => setLocModalOpen(false)}
        title={editingLoc ? t.warehouses.editLocation : t.warehouses.newLocation}
        subtitle={t.warehouses.hierarchyHint}
        footer={
          <>
            <Button variant="outline" onClick={() => setLocModalOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button onClick={form.handleSubmit(onSubmit)}>{t.common.save}</Button>
          </>
        }
      >
        <form className="space-y-3.5" onSubmit={form.handleSubmit(onSubmit)}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.warehouses.level}>
              <Controller
                control={form.control}
                name="level"
                render={({ field }) => (
                  <Select
                    searchable={false}
                    disabled={Boolean(editingLoc)}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'zone', label: t.enums.locationLevels.zone },
                      { value: 'rack', label: t.enums.locationLevels.rack },
                      { value: 'shelf', label: t.enums.locationLevels.shelf },
                      { value: 'bin', label: t.enums.locationLevels.bin },
                    ]}
                  />
                )}
              />
            </Field>
            <Field label={t.warehouses.parentLocation}>
              <Controller
                control={form.control}
                name="parentId"
                render={({ field }) => (
                  <Select
                    disabled={Boolean(editingLoc)}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: '', label: t.warehouses.topLevelZone },
                      ...allWhLocations.map((l) => ({
                        value: l.id,
                        label: l.fullPath,
                        sublabel: t.enums.locationLevels[l.level],
                      })),
                    ]}
                  />
                )}
              />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.warehouses.code} required error={form.formState.errors.code?.message}>
              <input
                {...form.register('code')}
                disabled={Boolean(editingLoc)}
                className={`${inputClass} font-mono uppercase`}
                placeholder="e.g. Z-A, R-01, S-01, B-04"
              />
            </Field>
            <Field label={t.warehouses.locationType}>
              <Controller
                control={form.control}
                name="locationType"
                render={({ field }) => (
                  <Select
                    searchable={false}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'receiving', label: t.enums.locationTypes.receiving },
                      { value: 'bulk_storage', label: t.enums.locationTypes.bulk_storage },
                      { value: 'picking', label: t.enums.locationTypes.picking },
                      { value: 'cold_storage', label: t.enums.locationTypes.cold_storage },
                      { value: 'quarantine', label: t.enums.locationTypes.quarantine },
                      { value: 'dispatch', label: t.enums.locationTypes.dispatch },
                    ]}
                  />
                )}
              />
            </Field>
          </div>
          <Field label={t.warehouses.locationName} required error={form.formState.errors.name?.message}>
            <input {...form.register('name')} className={inputClass} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t.warehouses.capacity} required error={form.formState.errors.capacityUnits?.message}>
              <input type="number" {...form.register('capacityUnits')} className={inputClass} />
            </Field>
            <Field label={t.common.status}>
              <Controller
                control={form.control}
                name="status"
                render={({ field }) => (
                  <Select
                    searchable={false}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'active', label: t.common.active },
                      { value: 'blocked', label: t.common.blocked },
                    ]}
                  />
                )}
              />
            </Field>
          </div>
        </form>
      </Modal>

      {/* Location Stock & Product Assignment Drawer */}
      <Drawer
        open={Boolean(inspectLoc)}
        onClose={() => setInspectLoc(null)}
        title={inspectLoc ? `${inspectLoc.fullPath} — ${inspectLoc.name}` : ''}
        subtitle={inspectLoc ? `${warehouse.code} · ${t.enums.locationTypes[inspectLoc.locationType]}` : ''}
      >
        {inspectLoc && (
          <div className="space-y-5">
            <Card padding="sm">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <MapPin className="w-3.5 h-3.5 text-[#1F4263]" />
                  {t.warehouses.capacityUsage}
                </span>
                <span className="font-semibold text-[#142A43] tabular-nums">
                  {formatNumber(inspectLoc.occupiedUnits, locale)} / {formatNumber(inspectLoc.capacityUnits, locale)} {t.common.units}
                </span>
              </div>
            </Card>

            {hasPermission('locations.manage') && (
              <Card padding="sm">
                <CardHeader title={t.warehouses.assignProduct} className="mb-2" />
                <div className="flex gap-2">
                  <Select
                    className="flex-1 min-w-0"
                    value={assignProductId}
                    onChange={setAssignProductId}
                    options={products.map((p) => ({
                      value: p.id,
                      label: locale === 'ar' ? p.nameAr : p.name,
                      sublabel: p.sku,
                    }))}
                  />
                  <Button
                    onClick={() => {
                      if (!assignProductId) return;
                      assignProductToLocation(
                        assignProductId,
                        warehouse.id,
                        inspectLoc.id,
                        currentUser.fullName
                      );
                      addToast({
                        type: 'success',
                        title: t.warehouses.assignProduct,
                      });
                    }}
                  >
                    {t.warehouses.assignBtn}
                  </Button>
                </div>
              </Card>
            )}

            <div>
              <h4 className="text-xs font-semibold text-[#142A43] mb-2">
                {t.warehouses.stockInLocation} ({locationBalances.length})
              </h4>
              {locationBalances.length === 0 ? (
                <EmptyState title={t.warehouses.noStockInLocation} />
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-md bg-white">
                  {locationBalances.map((b) => {
                    const p = products.find((x) => x.id === b.productId);
                    const avail = computeAvailableQty(b);
                    return (
                      <div key={b.id} className="p-3 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <Link
                            to={`/products/${b.productId}`}
                            className="font-medium text-[#142A43] hover:underline block truncate"
                          >
                            {p ? (locale === 'ar' ? p.nameAr : p.name) : b.productId}
                          </Link>
                          <div className="font-mono text-[11px] text-slate-400">{p?.sku}</div>
                        </div>
                        <div className="text-end shrink-0 tabular-nums">
                          <div className="font-semibold text-[#142A43]">On-Hand: {b.onHandQty}</div>
                          <div className="text-[11px] text-emerald-700">Available: {avail}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
