import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Field, inputClass } from '../../components/ui/FormFields';
import { Select } from '../../components/ui/Select';
import { stockflowApi } from '../../services/stockflowApi';
import { useAuthStore } from '../../stores/useAuthStore';
import { useInventoryStore } from '../../stores/useInventoryStore';
import { useT } from '../../stores/useLocaleStore';
import { useUiStore } from '../../stores/useUiStore';
import type { ReportData } from '../../types/domain';

const REPORT_TYPES = [
  { value: 'inventory-summary', labelEn: 'Inventory Summary', labelAr: 'ملخص المخزون' },
  { value: 'valuation', labelEn: 'Stock Valuation', labelAr: 'تقييم المخزون' },
  { value: 'low-stock', labelEn: 'Low Stock Alerts', labelAr: 'تنبيهات انخفاض المخزون' },
  { value: 'out-of-stock', labelEn: 'Out of Stock Items', labelAr: 'الأصناف النافدة' },
  { value: 'reserved-stock', labelEn: 'Reserved Stock', labelAr: 'المخزون المحجوز' },
  { value: 'incoming-outgoing', labelEn: 'Incoming / Outgoing / In-Transit', labelAr: 'الوارد والصادر وقيد النقل' },
  { value: 'stock-movements', labelEn: 'Stock Movement Ledger', labelAr: 'دفتر حركات المخزون' },
  { value: 'batches-expiry', labelEn: 'Batches & Expiry', labelAr: 'التشغيلات وتواريخ الصلاحية' },
  { value: 'serials', labelEn: 'Serial Numbers', labelAr: 'الأرقام التسلسلية' },
  { value: 'purchase-orders', labelEn: 'Purchase Orders', labelAr: 'أوامر الشراء' },
  { value: 'transfers', labelEn: 'Warehouse Transfers', labelAr: 'التحويلات المخزنية' },
  { value: 'adjustments', labelEn: 'Stock Adjustments', labelAr: 'تسويات المخزون' },
  { value: 'stock-counts', labelEn: 'Stocktaking & Variances', labelAr: 'الجرد والفروقات' },
  { value: 'returns', labelEn: 'Returns & Inspection', labelAr: 'المرتجعات والفحص' },
];

export function ReportsPage() {
  const { t, locale } = useT();
  const { warehouses } = useInventoryStore();
  const canExport = useAuthStore((s) => s.hasPermission('reports.export'));
  const addToast = useUiStore((s) => s.addToast);

  const [reportType, setReportType] = useState('inventory-summary');
  const [warehouseId, setWarehouseId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await stockflowApi.getReport(reportType, {
        warehouseId: warehouseId || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      });
      setReport(res.data);
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Report load failed',
      });
    } finally {
      setLoading(false);
    }
  }, [reportType, warehouseId, dateFrom, dateTo, addToast, t.common.errorTitle]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleExport = async (format: 'csv' | 'excel') => {
    try {
      const blob = await stockflowApi.exportReport(reportType, format, locale, {
        warehouseId: warehouseId || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `stockflow-${reportType}.${format === 'csv' ? 'csv' : 'xls'}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      addToast({
        type: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Export failed',
      });
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t.reports.title}
        subtitle={t.reports.subtitle}
        breadcrumbs={[{ label: t.nav.dashboard, to: '/' }, { label: t.nav.reports }]}
        actions={
          <div className="flex flex-wrap gap-2 print:hidden">
            {canExport && (
              <>
                <Button size="sm" variant="secondary" onClick={() => void handleExport('csv')}>
                  <Download className="w-3.5 h-3.5" />
                  <span>{t.reports.exportCsv}</span>
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void handleExport('excel')}>
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>{t.reports.exportExcel}</span>
                </Button>
              </>
            )}
            <Button size="sm" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              <span>{t.reports.printReport}</span>
            </Button>
          </div>
        }
      />

      <Card className="print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <Field label={t.reports.reportType}>
            <Select
              searchable={false}
              value={reportType}
              onChange={setReportType}
              options={REPORT_TYPES.map((r) => ({
                value: r.value,
                label: locale === 'ar' ? r.labelAr : r.labelEn,
              }))}
            />
          </Field>
          <Field label={t.ops.warehouse}>
            <Select
              searchable={false}
              value={warehouseId}
              onChange={setWarehouseId}
              options={[
                { value: '', label: t.admin.allWarehouses },
                ...warehouses.map((w) => ({
                  value: w.id,
                  label: `${w.code} — ${locale === 'ar' ? w.nameAr : w.name}`,
                })),
              ]}
            />
          </Field>
          <Field label={locale === 'ar' ? 'من تاريخ' : 'Date From'}>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className={inputClass} />
          </Field>
          <Field label={locale === 'ar' ? 'إلى تاريخ' : 'Date To'}>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className={inputClass} />
          </Field>
        </div>
      </Card>

      {report && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200 text-xs">
            <div className="font-semibold text-[#142A43]">
              {t.reports.summary}: {Object.entries(report.summary).map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}
            </div>
            <div className="text-slate-500">
              {report.rows.length} {t.reports.rows}
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-slate-500">{t.common.loading}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    {report.columns.map((c) => (
                      <th key={c.key} className="p-2.5 text-start font-semibold">
                        {locale === 'ar' ? c.labelAr : c.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.rows.length === 0 ? (
                    <tr>
                      <td colSpan={report.columns.length} className="p-8 text-center text-slate-400">
                        {t.common.noData}
                      </td>
                    </tr>
                  ) : (
                    report.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50/70">
                        {report.columns.map((c) => (
                          <td key={c.key} className="p-2.5 text-[#142A43] whitespace-nowrap">
                            {String(row[c.key] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
