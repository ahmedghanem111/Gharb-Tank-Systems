import { ArrowLeft, Edit } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PageHeader } from '../../components/layout/PageHeader';
import { Badge } from '../../components/ui/Badge';
import { BarcodePreview } from '../../components/ui/BarcodePreview';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency, formatDateTime, formatNumber } from '../../i18n/formatters';
import { useAuthStore } from '../../stores/useAuthStore';
import {
  computeAvailableQty,
  computeStockStatus,
  useInventoryStore,
} from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { ProductFormModal } from './ProductFormModal';

export function ProductDetailPage() {
  const { id } = useParams();
  const { t, locale } = useT();
  const {
    products,
    categories,
    brands,
    suppliers,
    warehouses,
    locations,
    stockBalances,
    movements,
    settings,
  } = useInventoryStore();
  const hasPermission = useAuthStore((s) => s.hasPermission);
  const [editOpen, setEditOpen] = useState(false);

  const product = products.find((p) => p.id === id);

  if (!product) {
    return (
      <Card>
        <EmptyState
          title="Product not found"
          description="The requested SKU could not be found in the catalog."
          action={
            <Link to="/products">
              <Button variant="outline">{t.common.back}</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const category = categories.find((c) => c.id === product.categoryId);
  const brand = brands.find((b) => b.id === product.brandId);
  const supplier = suppliers.find((s) => s.id === product.preferredSupplierId);
  const productBalances = stockBalances.filter((b) => b.productId === product.id);
  const productMovements = movements.filter((m) => m.productId === product.id);

  const totalOnHand = productBalances.reduce((s, b) => s + b.onHandQty, 0);
  const totalReserved = productBalances.reduce((s, b) => s + b.reservedQty, 0);
  const totalAvailable = productBalances.reduce((s, b) => s + computeAvailableQty(b), 0);
  const marginPct =
    product.sellingPrice > 0
      ? (((product.sellingPrice - product.purchasePrice) / product.sellingPrice) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-5">
      <PageHeader
        title={locale === 'ar' ? product.nameAr : product.name}
        subtitle={`${product.sku} · ${product.description}`}
        breadcrumbs={[
          { label: t.nav.dashboard, to: '/' },
          { label: t.nav.products, to: '/products' },
          { label: product.sku },
        ]}
        actions={
          <>
            <Link to="/products">
              <Button variant="outline" icon={<ArrowLeft className="w-3.5 h-3.5" />}>
                {t.common.back}
              </Button>
            </Link>
            {hasPermission('products.edit') && (
              <Button icon={<Edit className="w-3.5 h-3.5" />} onClick={() => setEditOpen(true)}>
                {t.common.edit}
              </Button>
            )}
          </>
        }
      />

      {/* Top Spec & Barcode Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader title={t.products.catalogSpecs} />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <div className="text-slate-400">{t.products.sku}</div>
              <div className="font-mono font-semibold text-[#142A43] mt-0.5">{product.sku}</div>
            </div>
            <div>
              <div className="text-slate-400">{t.products.category}</div>
              <div className="font-medium text-slate-800 mt-0.5">
                {category ? (locale === 'ar' ? category.nameAr : category.name) : '-'}
              </div>
            </div>
            <div>
              <div className="text-slate-400">{t.products.brand}</div>
              <div className="font-medium text-slate-800 mt-0.5">
                {brand ? (locale === 'ar' ? brand.nameAr : brand.name) : '-'}
              </div>
            </div>
            <div>
              <div className="text-slate-400">{t.products.purchasePrice}</div>
              <div className="font-semibold text-[#142A43] mt-0.5 tabular-nums">
                {formatCurrency(product.purchasePrice, settings.currency, locale)}
              </div>
            </div>
            <div>
              <div className="text-slate-400">{t.products.sellingPrice}</div>
              <div className="font-semibold text-[#142A43] mt-0.5 tabular-nums">
                {formatCurrency(product.sellingPrice, settings.currency, locale)}{' '}
                <span className="text-[11px] font-normal text-emerald-700">({marginPct}% {t.products.marginLabel})</span>
              </div>
            </div>
            <div>
              <div className="text-slate-400">{t.products.preferredSupplier}</div>
              <div className="font-medium text-slate-800 mt-0.5">
                {supplier ? (locale === 'ar' ? supplier.nameAr : supplier.name) : '-'}
              </div>
            </div>
            <div>
              <div className="text-slate-400">{t.products.thresholdsLabel}</div>
              <div className="font-mono text-[#142A43] mt-0.5">
                {product.minStockLevel} / {product.reorderPoint} / {product.maxStockLevel}
              </div>
            </div>
            <div>
              <div className="text-slate-400">{t.products.trackingType}</div>
              <div className="mt-0.5">
                <Badge tone="info">{t.enums.tracking[product.trackingType]}</Badge>
              </div>
            </div>
            <div>
              <div className="text-slate-400">{t.common.status}</div>
              <div className="mt-0.5">
                <Badge tone={product.status === 'active' ? 'success' : 'neutral'}>
                  {t.common[product.status]}
                </Badge>
              </div>
            </div>
          </div>

          {product.additionalUnits.length > 0 && (
            <div className="mt-5 pt-4 border-t border-slate-200">
              <div className="text-xs font-semibold text-[#142A43] mb-2">
                {t.products.unitConversions}
              </div>
              <div className="flex flex-wrap gap-2">
                {product.additionalUnits.map((u, idx) => (
                  <div
                    key={idx}
                    className="px-3 py-1.5 rounded bg-slate-50 border border-slate-200 text-xs text-slate-700"
                  >
                    1 <span className="font-semibold">{locale === 'ar' ? u.unitNameAr : u.unitName}</span> ={' '}
                    <span className="font-mono font-semibold text-[#142A43]">{u.conversionFactor}</span>{' '}
                    {locale === 'ar' ? product.baseUnitAr : product.baseUnit}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <CardHeader title={t.products.barcodeSummary} />
            <div className="flex justify-center py-2">
              <BarcodePreview value={product.barcode} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-200 text-center">
            <div>
              <div className="text-[11px] text-slate-400">{t.inventory.onHand}</div>
              <div className="text-base font-bold text-[#142A43] tabular-nums">
                {formatNumber(totalOnHand, locale)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">{t.inventory.reserved}</div>
              <div className="text-base font-bold text-amber-700 tabular-nums">
                {formatNumber(totalReserved, locale)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">{t.inventory.available}</div>
              <div className="text-base font-bold text-emerald-700 tabular-nums">
                {formatNumber(totalAvailable, locale)}
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Variants if present */}
      {product.variants.length > 0 && (
        <Card>
          <CardHeader title={t.products.variants} />
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 text-start">{t.products.variantCol}</th>
                  <th className="py-2 text-start">{t.products.sku}</th>
                  <th className="py-2 text-start">{t.products.barcode}</th>
                  <th className="py-2 text-start">{t.products.purchasePrice}</th>
                  <th className="py-2 text-start">{t.products.sellingPrice}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {product.variants.map((v) => (
                  <tr key={v.id}>
                    <td className="py-2 font-medium text-[#142A43]">{v.name}</td>
                    <td className="py-2 font-mono">{v.sku}</td>
                    <td className="py-2 font-mono text-slate-500">{v.barcode}</td>
                    <td className="py-2 tabular-nums">
                      {formatCurrency(v.purchasePrice, settings.currency, locale)}
                    </td>
                    <td className="py-2 tabular-nums font-medium">
                      {formatCurrency(v.sellingPrice, settings.currency, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Warehouse Availability */}
      <Card>
        <CardHeader title={t.products.warehouseAvailability} />
        {productBalances.length === 0 ? (
          <EmptyState title={t.products.noBalances} description={t.products.noBalancesHint} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-2 text-start">{t.inventory.warehouseCol}</th>
                  <th className="py-2 text-start">{t.products.storageLocationCol}</th>
                  <th className="py-2 text-end">{t.inventory.onHand}</th>
                  <th className="py-2 text-end">{t.inventory.reserved}</th>
                  <th className="py-2 text-end">{t.inventory.available}</th>
                  <th className="py-2 text-end">{t.inventory.incoming}</th>
                  <th className="py-2 text-start ps-4">{t.inventory.stockStatus}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {productBalances.map((b) => {
                  const wh = warehouses.find((w) => w.id === b.warehouseId);
                  const loc = locations.find((l) => l.id === b.locationId);
                  const avail = computeAvailableQty(b);
                  const st = computeStockStatus(b, product);
                  return (
                    <tr key={b.id}>
                      <td className="py-2.5 font-medium text-[#142A43]">
                        <Link to={`/warehouses/${b.warehouseId}`} className="hover:underline">
                          {wh ? `${wh.code} — ${locale === 'ar' ? wh.nameAr : wh.name}` : b.warehouseId}
                        </Link>
                      </td>
                      <td className="py-2.5 font-mono text-slate-600">{loc?.fullPath ?? b.locationId}</td>
                      <td className="py-2.5 text-end font-semibold tabular-nums">{b.onHandQty}</td>
                      <td className="py-2.5 text-end text-amber-700 tabular-nums">{b.reservedQty}</td>
                      <td className="py-2.5 text-end text-emerald-700 font-semibold tabular-nums">{avail}</td>
                      <td className="py-2.5 text-end text-slate-500 tabular-nums">{b.incomingQty}</td>
                      <td className="py-2.5 ps-4">
                        <Badge
                          tone={
                            st === 'in_stock'
                              ? 'success'
                              : st === 'low_stock'
                              ? 'warning'
                              : st === 'out_of_stock'
                              ? 'danger'
                              : 'info'
                          }
                        >
                          {t.inventory.statuses[st]}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Product Movement History */}
      <Card>
        <CardHeader title={t.products.movementHistory} />
        {productMovements.length === 0 ? (
          <EmptyState title={t.products.noMovements} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-2 text-start">{t.movements.reference}</th>
                  <th className="py-2 text-start">{t.movements.type}</th>
                  <th className="py-2 text-start">{t.products.warehouseBinCol}</th>
                  <th className="py-2 text-end">{t.movements.delta}</th>
                  <th className="py-2 text-end">{t.movements.balanceAfter}</th>
                  <th className="py-2 text-start ps-4">{t.movements.performedBy}</th>
                  <th className="py-2 text-start">{t.movements.postedAt}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {productMovements.map((m) => {
                  const wh = warehouses.find((w) => w.id === m.warehouseId);
                  const loc = locations.find((l) => l.id === m.locationId);
                  return (
                    <tr key={m.id}>
                      <td className="py-2.5 font-mono font-semibold text-[#142A43]">{m.referenceNumber}</td>
                      <td className="py-2.5">
                        <Badge tone="navy">{t.enums.movementTypes[m.type]}</Badge>
                      </td>
                      <td className="py-2.5 text-slate-600">
                        {wh?.code} · <span className="font-mono">{loc?.fullPath}</span>
                      </td>
                      <td
                        className={`py-2.5 text-end font-mono font-semibold tabular-nums ${
                          m.quantityDelta > 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </td>
                      <td className="py-2.5 text-end font-mono tabular-nums">{m.balanceAfter}</td>
                      <td className="py-2.5 ps-4">{m.performedBy}</td>
                      <td className="py-2.5 text-slate-500">{formatDateTime(m.postedAt, locale)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ProductFormModal open={editOpen} onClose={() => setEditOpen(false)} editingProduct={product} />
    </div>
  );
}
