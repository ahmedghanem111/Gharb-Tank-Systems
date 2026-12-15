import {
  AlertTriangle,
  ArrowLeftRight,
  CheckSquare,
  DollarSign,
  FileText,
  Package,
  PackageX,
  Warehouse as WarehouseIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { Select } from '../../components/ui/Select';
import { formatCurrency, formatDate, formatNumber } from '../../i18n/formatters';
import { apiClient } from '../../services/apiClient';
import { inventoryValueTrendData, monthlyMovementChartData } from '../../services/mockSeed';
import { stockflowApi } from '../../services/stockflowApi';
import {
  computeAvailableQty,
  computeStockStatus,
  useInventoryStore,
} from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import type { DashboardSummaryData } from '../../types/domain';

const CHART_COLORS = ['#142A43', '#1F4263', '#3CA0D8', '#65B9E8', '#94A3B8', '#0D9488'];

export function DashboardPage() {
  const { t, locale } = useT();
  const {
    products,
    categories,
    warehouses,
    stockBalances,
    batches,
    movements,
    purchaseOrders,
    transfers,
    suppliers,
    settings,
  } = useInventoryStore();

  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [apiSummary, setApiSummary] = useState<DashboardSummaryData | null>(null);

  useEffect(() => {
    if (!apiClient.getAuthToken()) return;
    let active = true;
    stockflowApi
      .getDashboardSummary({ warehouseId: warehouseFilter || undefined })
      .then((res) => {
        if (active) setApiSummary(res.data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [warehouseFilter, movements.length, stockBalances.length]);

  const metrics = useMemo(() => {
    const activeProducts = products.filter((p) => p.status === 'active').length;
    const totalStockValue = stockBalances.reduce((sum, b) => sum + b.onHandQty * b.unitCost, 0);
    const activeWarehouses = warehouses.filter((w) => w.status === 'active').length;

    let lowStockCount = 0;
    let outOfStockCount = 0;
    const lowStockList: {
      balanceId: string;
      productId: string;
      sku: string;
      name: string;
      warehouseCode: string;
      available: number;
      reorderPoint: number;
      status: 'low_stock' | 'out_of_stock';
    }[] = [];

    for (const b of stockBalances) {
      const prod = products.find((p) => p.id === b.productId);
      const wh = warehouses.find((w) => w.id === b.warehouseId);
      const status = computeStockStatus(b, prod);
      if (status === 'low_stock') lowStockCount += 1;
      if (status === 'out_of_stock') outOfStockCount += 1;
      if ((status === 'low_stock' || status === 'out_of_stock') && prod && wh) {
        lowStockList.push({
          balanceId: b.id,
          productId: prod.id,
          sku: prod.sku,
          name: locale === 'ar' ? prod.nameAr : prod.name,
          warehouseCode: wh.code,
          available: computeAvailableQty(b),
          reorderPoint: prod.reorderPoint,
          status,
        });
      }
    }

    const pendingPOs = purchaseOrders.filter((po) =>
      ['pending_approval', 'approved', 'sent', 'partially_received'].includes(po.status)
    ).length;
    const pendingTransfers = transfers.filter((tr) =>
      ['pending_approval', 'approved', 'picking', 'dispatched', 'in_transit'].includes(tr.status)
    ).length;
    const pendingApprovalsList = [
      ...purchaseOrders
        .filter((po) => po.status === 'pending_approval')
        .map((po) => ({
          id: po.id,
          ref: po.poNumber,
          kind: t.dashboard.sections.purchaseOrderKind,
          amountOrQty: formatCurrency(po.totalAmount, settings.currency, locale),
          by: po.createdBy,
          to: '/purchase-orders',
        })),
      ...transfers
        .filter((tr) => tr.status === 'pending_approval')
        .map((tr) => ({
          id: tr.id,
          ref: tr.transferNumber,
          kind: t.dashboard.sections.stockTransferKind,
          amountOrQty: `${formatNumber(tr.totalQty, locale)} ${t.common.units}`,
          by: tr.requestedBy,
          to: '/stock-transfers',
        })),
    ];

    return {
      activeProducts,
      totalStockValue,
      activeWarehouses,
      lowStockCount,
      outOfStockCount,
      pendingPOs,
      pendingTransfers,
      pendingApprovalsCount: pendingApprovalsList.length,
      lowStockList,
      pendingApprovalsList,
    };
  }, [products, warehouses, stockBalances, purchaseOrders, transfers, settings, locale, t]);

  const warehouseDistData = useMemo(() => {
    if (apiSummary) {
      return apiSummary.warehouseDistribution.map((w) => ({
        name: w.code,
        value: Math.round(w.stockValue),
        units: w.onHandQty,
      }));
    }
    return warehouses.map((w) => {
      const rows = stockBalances.filter((b) => b.warehouseId === w.id);
      const value = rows.reduce((s, r) => s + r.onHandQty * r.unitCost, 0);
      const units = rows.reduce((s, r) => s + r.onHandQty, 0);
      return {
        name: w.code,
        value: Math.round(value),
        units,
      };
    });
  }, [apiSummary, warehouses, stockBalances]);

  const topMovingData = useMemo(() => {
    if (apiSummary) {
      return apiSummary.topMovingProducts.map((p) => ({
        sku: p.sku,
        volume: p.totalVolume,
      }));
    }
    const map = new Map<string, number>();
    for (const m of movements) {
      map.set(m.productId, (map.get(m.productId) ?? 0) + Math.abs(m.quantityDelta));
    }
    return Array.from(map.entries())
      .map(([productId, volume]) => {
        const p = products.find((x) => x.id === productId);
        return {
          sku: p?.sku ?? productId,
          volume,
        };
      })
      .sort((a, b) => b.volume - a.volume)
      .slice(0, 6);
  }, [apiSummary, movements, products]);

  const categoryDistData = useMemo(() => {
    if (apiSummary) {
      return apiSummary.categoryDistribution.map((c) => ({
        name: locale === 'ar' ? c.nameAr : c.name,
        value: Math.round(c.stockValue),
      }));
    }
    const map = new Map<string, number>();
    for (const b of stockBalances) {
      const p = products.find((x) => x.id === b.productId);
      if (!p) continue;
      const cat = categories.find((c) => c.id === p.categoryId);
      const rootCat = cat?.parentId ? categories.find((c) => c.id === cat.parentId) : cat;
      const label = rootCat
        ? locale === 'ar'
          ? rootCat.nameAr
          : rootCat.name
        : t.dashboard.charts.otherCategory;
      map.set(label, (map.get(label) ?? 0) + b.onHandQty * b.unitCost);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value: Math.round(value) }));
  }, [apiSummary, stockBalances, products, categories, locale, t.dashboard.charts.otherCategory]);

  const expiringBatches = useMemo(
    () => batches.filter((b) => b.expiryDate && b.status === 'expiring_soon'),
    [batches]
  );

  const kpis = [
    {
      label: t.dashboard.kpis.totalProducts,
      value: formatNumber(apiSummary ? apiSummary.kpis.activeProducts : metrics.activeProducts, locale),
      icon: Package,
      tone: 'text-[#142A43] bg-slate-100',
      to: '/products',
    },
    {
      label: t.dashboard.kpis.totalStockValue,
      value: formatCurrency(
        apiSummary ? apiSummary.kpis.totalStockValue : metrics.totalStockValue,
        settings.currency,
        locale
      ),
      icon: DollarSign,
      tone: 'text-[#1F4263] bg-[#65B9E8]/20',
      to: '/inventory',
    },
    {
      label: t.dashboard.kpis.totalWarehouses,
      value: formatNumber(apiSummary ? apiSummary.kpis.warehouseCount : metrics.activeWarehouses, locale),
      icon: WarehouseIcon,
      tone: 'text-[#142A43] bg-slate-100',
      to: '/warehouses',
    },
    {
      label: t.dashboard.kpis.lowStockItems,
      value: formatNumber(apiSummary ? apiSummary.kpis.lowStockCount : metrics.lowStockCount, locale),
      icon: AlertTriangle,
      tone: 'text-amber-700 bg-amber-50',
      to: '/inventory',
    },
    {
      label: t.dashboard.kpis.outOfStockItems,
      value: formatNumber(apiSummary ? apiSummary.kpis.outOfStockCount : metrics.outOfStockCount, locale),
      icon: PackageX,
      tone: 'text-rose-700 bg-rose-50',
      to: '/inventory',
    },
    {
      label: t.dashboard.kpis.pendingPOs,
      value: formatNumber(
        apiSummary ? apiSummary.pendingDocuments.openPurchaseOrders : metrics.pendingPOs,
        locale
      ),
      icon: FileText,
      tone: 'text-[#1F4263] bg-slate-100',
      to: '/purchase-orders',
    },
    {
      label: t.dashboard.kpis.pendingTransfers,
      value: formatNumber(
        apiSummary ? apiSummary.pendingDocuments.inTransitTransfers : metrics.pendingTransfers,
        locale
      ),
      icon: ArrowLeftRight,
      tone: 'text-[#1F4263] bg-[#65B9E8]/20',
      to: '/stock-transfers',
    },
    {
      label: t.dashboard.kpis.pendingApprovals,
      value: formatNumber(
        apiSummary ? apiSummary.kpis.pendingApprovalsCount : metrics.pendingApprovalsCount,
        locale
      ),
      icon: CheckSquare,
      tone: 'text-amber-700 bg-amber-50',
      to: '/purchase-orders',
    },
  ];

  const movementDataLocalized = apiSummary
    ? apiSummary.movementTrend.map((d) => ({
        label: d.date,
        inbound: d.inbound,
        outbound: d.outbound,
        transfers: 0,
      }))
    : monthlyMovementChartData.map((d) => ({
        ...d,
        label: locale === 'ar' ? d.monthAr : d.month,
      }));
  const valueTrendLocalized = apiSummary
    ? apiSummary.warehouseDistribution.map((w) => ({
        label: w.code,
        value: Math.round(w.stockValue),
      }))
    : inventoryValueTrendData.map((d) => ({
        ...d,
        label: locale === 'ar' ? d.monthAr : d.month,
      }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.dashboard.title}
        subtitle={t.dashboard.subtitle}
        actions={
          <Select
            size="sm"
            searchable={false}
            className="w-52"
            value={warehouseFilter}
            onChange={setWarehouseFilter}
            options={[
              { value: '', label: t.admin.allWarehouses },
              ...warehouses.map((w) => ({
                value: w.id,
                label: `${w.code} — ${locale === 'ar' ? w.nameAr : w.name}`,
              })),
            ]}
          />
        }
      />

      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Link key={kpi.label} to={kpi.to} className="block group">
              <Card
                padding="sm"
                className="h-full hover:border-[#65B9E8] transition-colors"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={`p-1.5 rounded-md ${kpi.tone}`}>
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="text-base font-bold text-[#142A43] tabular-nums truncate">
                  {kpi.value}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 leading-tight group-hover:text-[#1F4263]">
                  {kpi.label}
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Primary Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card className="xl:col-span-7">
          <CardHeader
            title={t.dashboard.charts.movementOverview}
            subtitle={t.dashboard.charts.movementSub}
          />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={movementDataLocalized} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: '#CBD5E1' }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="inbound" name={t.dashboard.charts.inbound} fill="#142A43" radius={[3, 3, 0, 0]} />
                <Bar dataKey="outbound" name={t.dashboard.charts.outbound} fill="#65B9E8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="transfers" name={t.dashboard.charts.transfers} fill="#1F4263" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader
            title={t.dashboard.charts.valueTrend}
            subtitle={t.dashboard.charts.valueTrendSub}
          />
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={valueTrendLocalized}>
                <defs>
                  <linearGradient id="valGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#65B9E8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#65B9E8" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6, borderColor: '#CBD5E1' }} />
                <Area
                  type="monotone"
                  dataKey="value"
                  name={t.dashboard.charts.stockValue}
                  stroke="#142A43"
                  strokeWidth={2}
                  fill="url(#valGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Secondary Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card>
          <CardHeader
            title={t.dashboard.charts.warehouseDist}
            subtitle={t.dashboard.charts.warehouseDistSub}
          />
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={warehouseDistData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                <Bar dataKey="value" name={t.dashboard.charts.valuation} fill="#1F4263" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title={t.dashboard.charts.topMoving}
            subtitle={t.dashboard.charts.topMovingSub}
          />
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topMovingData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis
                  dataKey="sku"
                  type="category"
                  width={98}
                  tick={{ fontSize: 10, fill: '#334155' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                <Bar dataKey="volume" name={t.dashboard.charts.unitsMoved} fill="#65B9E8" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <CardHeader
            title={t.dashboard.charts.categoryDist}
            subtitle={t.dashboard.charts.categoryDistSub}
          />
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryDistData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={76}
                  paddingAngle={2}
                >
                  {categoryDistData.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 6 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* 6 Operational Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* 1. Recent Stock Movements */}
        <Card>
          <CardHeader
            title={t.dashboard.sections.recentMovements}
            action={
              <Link to="/stock-movements" className="text-xs font-medium text-[#1F4263] hover:underline">
                {t.common.viewDetails}
              </Link>
            }
          />
          <div className="divide-y divide-slate-100 text-xs">
            {movements.slice(0, 5).map((m) => {
              const p = products.find((x) => x.id === m.productId);
              const w = warehouses.find((x) => x.id === m.warehouseId);
              const positive = m.quantityDelta > 0;
              return (
                <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-[#142A43] truncate">
                      {p ? (locale === 'ar' ? p.nameAr : p.name) : m.productId}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      <span className="font-mono">{m.referenceNumber}</span> · {w?.code}
                    </div>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums shrink-0 ${
                      positive ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {positive ? `+${m.quantityDelta}` : m.quantityDelta}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* 2. Low Stock Alerts */}
        <Card>
          <CardHeader
            title={t.dashboard.sections.lowStockAlerts}
            action={
              <Link to="/inventory" className="text-xs font-medium text-[#1F4263] hover:underline">
                {t.common.viewDetails}
              </Link>
            }
          />
          <div className="divide-y divide-slate-100 text-xs">
            {metrics.lowStockList.slice(0, 5).map((item) => (
              <Link
                key={item.balanceId}
                to={`/products/${item.productId}`}
                className="py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded"
              >
                <div className="min-w-0">
                  <div className="font-medium text-[#142A43] truncate">{item.name}</div>
                  <div className="text-[11px] text-slate-500">
                    <span className="font-mono">{item.sku}</span> · {item.warehouseCode}
                  </div>
                </div>
                <Badge tone={item.status === 'out_of_stock' ? 'danger' : 'warning'}>
                  {item.available} / {item.reorderPoint}
                </Badge>
              </Link>
            ))}
          </div>
        </Card>

        {/* 3. Expiring Items */}
        <Card>
          <CardHeader
            title={t.dashboard.sections.expiringItems}
            action={
              <Link to="/inventory" className="text-xs font-medium text-[#1F4263] hover:underline">
                {t.common.viewDetails}
              </Link>
            }
          />
          <div className="divide-y divide-slate-100 text-xs">
            {expiringBatches.map((bat) => {
              const p = products.find((x) => x.id === bat.productId);
              const w = warehouses.find((x) => x.id === bat.warehouseId);
              return (
                <div key={bat.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-[#142A43] truncate">
                      {p ? (locale === 'ar' ? p.nameAr : p.name) : bat.productId}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {t.dashboard.sections.batchLabel} <span className="font-mono">{bat.batchNumber}</span> · {w?.code} · {t.dashboard.sections.qtyLabel} {bat.quantity}
                    </div>
                  </div>
                  <Badge tone="warning">{bat.expiryDate ? formatDate(bat.expiryDate, locale) : '-'}</Badge>
                </div>
              );
            })}
          </div>
        </Card>

        {/* 4. Pending Approvals */}
        <Card>
          <CardHeader title={t.dashboard.sections.pendingApprovals} />
          <div className="divide-y divide-slate-100 text-xs">
            {metrics.pendingApprovalsList.map((ap) => (
              <Link
                key={ap.id}
                to={ap.to}
                className="py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50 -mx-2 px-2 rounded"
              >
                <div>
                  <div className="font-mono font-medium text-[#142A43]">{ap.ref}</div>
                  <div className="text-[11px] text-slate-500">
                    {ap.kind} · {ap.by}
                  </div>
                </div>
                <Badge tone="info">{ap.amountOrQty}</Badge>
              </Link>
            ))}
          </div>
        </Card>

        {/* 5. Recent Purchase Orders */}
        <Card>
          <CardHeader
            title={t.dashboard.sections.recentPOs}
            action={
              <Link to="/purchase-orders" className="text-xs font-medium text-[#1F4263] hover:underline">
                {t.common.viewDetails}
              </Link>
            }
          />
          <div className="divide-y divide-slate-100 text-xs">
            {purchaseOrders.map((po) => {
              const sup = suppliers.find((s) => s.id === po.supplierId);
              return (
                <div key={po.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono font-medium text-[#142A43]">{po.poNumber}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {sup ? (locale === 'ar' ? sup.nameAr : sup.name) : po.supplierId}
                    </div>
                  </div>
                  <div className="text-end shrink-0">
                    <div className="font-semibold text-[#142A43] tabular-nums">
                      {formatCurrency(po.totalAmount, settings.currency, locale)}
                    </div>
                    <Badge tone={po.status === 'received' ? 'success' : po.status === 'pending_approval' ? 'warning' : 'info'}>
                      {t.enums.orderStatuses[po.status]}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* 6. Recent Transfers */}
        <Card>
          <CardHeader
            title={t.dashboard.sections.recentTransfers}
            action={
              <Link to="/stock-transfers" className="text-xs font-medium text-[#1F4263] hover:underline">
                {t.common.viewDetails}
              </Link>
            }
          />
          <div className="divide-y divide-slate-100 text-xs">
            {transfers.map((tr) => {
              const src = warehouses.find((w) => w.id === tr.sourceWarehouseId);
              const dst = warehouses.find((w) => w.id === tr.destinationWarehouseId);
              return (
                <div key={tr.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono font-medium text-[#142A43]">{tr.transferNumber}</div>
                    <div className="text-[11px] text-slate-500">
                      {src?.code} → {dst?.code} · {formatNumber(tr.totalQty, locale)} {t.common.units}
                    </div>
                  </div>
                  <Badge tone={tr.status === 'received' ? 'success' : tr.status === 'in_transit' ? 'info' : 'warning'}>
                    {t.enums.orderStatuses[tr.status]}
                  </Badge>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
