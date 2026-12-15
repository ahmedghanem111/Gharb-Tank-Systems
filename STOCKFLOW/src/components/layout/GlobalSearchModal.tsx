import { FileText, MapPin, Package, Search, Warehouse, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';

export function GlobalSearchModal() {
  const { searchOpen, setSearchOpen } = useUiStore();
  const { locale, t } = useT();
  const navigate = useNavigate();
  const { products, warehouses, locations, purchaseOrders } = useInventoryStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(!searchOpen);
      } else if (e.key === 'Escape' && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, setSearchOpen]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedProducts = products
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.nameAr.includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.includes(q)
      )
      .slice(0, 5);
    const matchedWarehouses = warehouses
      .filter(
        (w) =>
          !q ||
          w.name.toLowerCase().includes(q) ||
          w.nameAr.includes(q) ||
          w.code.toLowerCase().includes(q)
      )
      .slice(0, 3);
    const matchedLocations = locations
      .filter((l) => !q || l.fullPath.toLowerCase().includes(q) || l.name.toLowerCase().includes(q))
      .slice(0, 3);
    const matchedPOs = purchaseOrders
      .filter((po) => !q || po.poNumber.toLowerCase().includes(q))
      .slice(0, 3);
    return { matchedProducts, matchedWarehouses, matchedLocations, matchedPOs };
  }, [query, products, warehouses, locations, purchaseOrders]);

  if (!searchOpen) return null;

  const go = (path: string) => {
    setSearchOpen(false);
    setQuery('');
    navigate(path);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-slate-900/45">
      <div className="fixed inset-0" onClick={() => setSearchOpen(false)} />
      <div className="relative z-10 w-full max-w-xl bg-white rounded-lg border border-slate-200 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-200">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.topbar.searchPlaceholder}
            className="flex-1 text-sm text-slate-800 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-3 text-xs">
          {results.matchedProducts.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t.nav.products}
              </div>
              {results.matchedProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => go(`/products/${p.id}`)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md hover:bg-slate-100 text-start cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Package className="w-3.5 h-3.5 text-[#1F4263] shrink-0" />
                    <span className="truncate font-medium text-[#142A43]">
                      {locale === 'ar' ? p.nameAr : p.name}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">{p.sku}</span>
                </button>
              ))}
            </div>
          )}

          {results.matchedWarehouses.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t.nav.warehouses}
              </div>
              {results.matchedWarehouses.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => go(`/warehouses/${w.id}`)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md hover:bg-slate-100 text-start cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Warehouse className="w-3.5 h-3.5 text-[#1F4263] shrink-0" />
                    <span className="truncate font-medium text-[#142A43]">
                      {locale === 'ar' ? w.nameAr : w.name}
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">{w.code}</span>
                </button>
              ))}
            </div>
          )}

          {results.matchedLocations.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t.warehouses.locations}
              </div>
              {results.matchedLocations.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => go(`/warehouses/${l.warehouseId}`)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md hover:bg-slate-100 text-start cursor-pointer"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-[#65B9E8] shrink-0" />
                    <span className="truncate font-medium text-[#142A43]">{l.name}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 shrink-0">{l.fullPath}</span>
                </button>
              ))}
            </div>
          )}

          {results.matchedPOs.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {t.nav.purchaseOrders}
              </div>
              {results.matchedPOs.map((po) => (
                <button
                  key={po.id}
                  type="button"
                  onClick={() => go('/purchase-orders')}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md hover:bg-slate-100 text-start cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <FileText className="w-3.5 h-3.5 text-[#1F4263]" />
                    <span className="font-mono font-medium text-[#142A43]">{po.poNumber}</span>
                  </span>
                  <span className="text-[11px] text-slate-500">{po.status}</span>
                </button>
              ))}
            </div>
          )}

          {results.matchedProducts.length === 0 &&
            results.matchedWarehouses.length === 0 &&
            results.matchedLocations.length === 0 &&
            results.matchedPOs.length === 0 && (
              <div className="py-8 text-center text-slate-400">{t.common.noData}</div>
            )}
        </div>
      </div>
    </div>
  );
}
