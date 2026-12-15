import { Link } from 'react-router-dom';
import { Badge } from '../../components/ui/Badge';
import { Card } from '../../components/ui/Card';
import { Drawer } from '../../components/ui/Drawer';
import { formatCurrency, formatDate, formatDateTime } from '../../i18n/formatters';
import {
  computeAvailableQty,
  computeStockStatus,
  useInventoryStore,
} from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import type { StockBalance } from '../../types/domain';

interface StockDetailDrawerProps {
  balance: StockBalance | null;
  onClose: () => void;
}

export function StockDetailDrawer({ balance, onClose }: StockDetailDrawerProps) {
  const { t, locale } = useT();
  const { products, warehouses, locations, batches, serials, movements, settings } =
    useInventoryStore();

  if (!balance) return null;

  const product = products.find((p) => p.id === balance.productId);
  const warehouse = warehouses.find((w) => w.id === balance.warehouseId);
  const location = locations.find((l) => l.id === balance.locationId);
  const available = computeAvailableQty(balance);
  const status = computeStockStatus(balance, product);
  const valuation = balance.onHandQty * balance.unitCost;

  const matchingBatches = batches.filter(
    (b) => b.productId === balance.productId && b.warehouseId === balance.warehouseId
  );
  const matchingSerials = serials.filter(
    (s) => s.productId === balance.productId && s.warehouseId === balance.warehouseId
  );
  const matchingMovements = movements.filter(
    (m) => m.productId === balance.productId && m.warehouseId === balance.warehouseId
  );

  return (
    <Drawer
      open={Boolean(balance)}
      onClose={onClose}
      title={t.inventory.stockDetails}
      subtitle={product ? `${product.sku} — ${locale === 'ar' ? product.nameAr : product.name}` : ''}
    >
      <div className="space-y-5 text-xs">
        {/* Location & Status */}
        <Card padding="sm">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-slate-400">{t.inventory.warehouseBin}</div>
              <div className="font-semibold text-[#142A43] mt-0.5">
                {warehouse?.code} — {warehouse ? (locale === 'ar' ? warehouse.nameAr : warehouse.name) : ''}
              </div>
              <div className="font-mono text-slate-600 mt-0.5">{location?.fullPath}</div>
            </div>
            <Badge
              tone={
                status === 'in_stock'
                  ? 'success'
                  : status === 'low_stock'
                  ? 'warning'
                  : status === 'out_of_stock'
                  ? 'danger'
                  : 'info'
              }
            >
              {t.inventory.statuses[status]}
            </Badge>
          </div>
        </Card>

        {/* Quantities Grid */}
        <div className="grid grid-cols-3 gap-2.5">
          <Card padding="sm">
            <div className="text-[11px] text-slate-400">{t.inventory.onHand}</div>
            <div className="text-lg font-bold text-[#142A43] tabular-nums">{balance.onHandQty}</div>
          </Card>
          <Card padding="sm">
            <div className="text-[11px] text-slate-400">{t.inventory.reserved}</div>
            <div className="text-lg font-bold text-amber-700 tabular-nums">{balance.reservedQty}</div>
          </Card>
          <Card padding="sm">
            <div className="text-[11px] text-slate-400">{t.inventory.available}</div>
            <div className="text-lg font-bold text-emerald-700 tabular-nums">{available}</div>
          </Card>
          <Card padding="sm">
            <div className="text-[11px] text-slate-400">{t.inventory.incoming}</div>
            <div className="text-base font-semibold text-[#1F4263] tabular-nums">{balance.incomingQty}</div>
          </Card>
          <Card padding="sm">
            <div className="text-[11px] text-slate-400">{t.inventory.outgoing}</div>
            <div className="text-base font-semibold text-slate-700 tabular-nums">{balance.outgoingQty}</div>
          </Card>
          <Card padding="sm">
            <div className="text-[11px] text-slate-400">{t.inventory.valuation}</div>
            <div className="text-base font-semibold text-[#142A43] tabular-nums">
              {formatCurrency(valuation, settings.currency, locale)}
            </div>
          </Card>
        </div>

        <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded px-3 py-2">
          {t.inventory.reservationRule}
        </p>

        {/* Batch / Expiry Records */}
        {matchingBatches.length > 0 && (
          <div>
            <h4 className="font-semibold text-[#142A43] mb-2">{t.inventory.batchTraceability}</h4>
            <div className="border border-slate-200 rounded-md divide-y divide-slate-100 bg-white">
              {matchingBatches.map((bat) => (
                <div key={bat.id} className="p-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-mono font-semibold text-[#142A43]">{bat.batchNumber}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.inventory.prodDate}:{' '}
                      {bat.productionDate ? formatDate(bat.productionDate, locale) : '-'}
                      {bat.expiryDate ? ` · ${t.inventory.expDate}: ${formatDate(bat.expiryDate, locale)}` : ''}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="font-semibold tabular-nums">{t.dashboard.sections.qtyLabel} {bat.quantity}</div>
                    <Badge tone={bat.status === 'expiring_soon' ? 'warning' : 'success'}>
                      {t.enums.batchStatuses[bat.status]}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Serial Numbers */}
        {matchingSerials.length > 0 && (
          <div>
            <h4 className="font-semibold text-[#142A43] mb-2">{t.inventory.serialTraceability}</h4>
            <div className="border border-slate-200 rounded-md divide-y divide-slate-100 bg-white">
              {matchingSerials.map((ser) => (
                <div key={ser.id} className="p-2.5 flex items-center justify-between">
                  <span className="font-mono font-medium text-[#142A43]">{ser.serialNumber}</span>
                  <Badge tone={ser.status === 'available' ? 'success' : 'warning'}>
                    {t.enums.batchStatuses[ser.status]}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Ledger Movements */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-semibold text-[#142A43]">{t.inventory.recentLedger}</h4>
            {product && (
              <Link to={`/products/${product.id}`} onClick={onClose} className="text-[#1F4263] hover:underline">
                {t.inventory.openProductSheet}
              </Link>
            )}
          </div>
          {matchingMovements.length === 0 ? (
            <p className="text-slate-400">{t.inventory.noLedgerFacility}</p>
          ) : (
            <div className="border border-slate-200 rounded-md divide-y divide-slate-100 bg-white">
              {matchingMovements.map((m) => (
                <div key={m.id} className="p-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-mono font-semibold text-[#142A43]">{m.referenceNumber}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.enums.movementTypes[m.type]} · {formatDateTime(m.postedAt, locale)}
                    </div>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      m.quantityDelta > 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {m.quantityDelta > 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}
