import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Eye, MessageCircle, Printer, X } from 'lucide-react';
import { apiRequest, getAdminToken } from '../../api/client';
import { QuotationRecord, QuotationStatus } from '../../types';
import { useToast } from '../../context/ToastContext';
import { CustomSelect } from '../../components/ui/CustomSelect';

const statusLabels: Record<QuotationStatus, string> = {
  new: 'جديد',
  awaiting_whatsapp: 'بانتظار تواصل واتساب',
  under_review: 'قيد المراجعة',
  quotation_sent: 'تم إرسال عرض السعر',
  approved: 'معتمد',
  rejected: 'مرفوض',
  completed: 'مكتمل',
  cancelled: 'ملغي',
};

export const AdminQuotationsPage: React.FC = () => {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<QuotationRecord | null>(null);
  const [newStatus, setNewStatus] = useState<QuotationStatus>('under_review');
  const [statusNote, setStatusNote] = useState('');
  const [internalNotes, setInternalNotes] = useState('');

  const { data: quotations, isLoading } = useQuery({
    queryKey: ['admin-quotations', search, statusFilter],
    queryFn: async () => {
      const qs = new URLSearchParams({ limit: '50' });
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);
      const res = await apiRequest<{ success: boolean; data: QuotationRecord[] }>(
        `/admin/quotations?${qs.toString()}`,
        { isAdmin: true }
      );
      return res.data;
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async () => {
      if (!selected) return;
      return apiRequest<{ success: boolean; data: QuotationRecord }>(
        `/admin/quotations/${selected._id}/status`,
        {
          method: 'PATCH',
          isAdmin: true,
          body: JSON.stringify({ status: newStatus, note: statusNote, internalNotes }),
        }
      );
    },
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-quotations'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
      if (res?.data) setSelected(res.data);
      setStatusNote('');
      showToast('تم تحديث حالة الطلب');
    },
    onError: (err) => showToast(err instanceof Error ? err.message : 'تعذر التحديث', 'error'),
  });

  const handleExportCsv = async () => {
    const token = getAdminToken();
    const res = await fetch('/api/admin/quotations/export', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mgd-quotations.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const openDetail = (q: QuotationRecord) => {
    setSelected(q);
    setNewStatus(q.status);
    setInternalNotes(q.internalNotes || '');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#202B25]">طلبات عروض الأسعار</h1>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E3E9E4] bg-white hover:bg-[#EAF2ED] text-sm font-semibold text-[#145333]"
        >
          <Download className="w-4 h-4" />
          <span>تصدير CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#E3E9E4] rounded-xl p-4 flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث برقم الطلب أو اسم العميل أو الهاتف..."
          className="flex-1 min-w-56 bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm"
        />
        <CustomSelect
          value={statusFilter}
          onChange={(val) => setStatusFilter(val)}
          ariaLabel="تصفية حسب الحالة"
          className="min-w-44"
          options={[
            { value: '', label: 'كل الحالات' },
            ...Object.entries(statusLabels).map(([k, label]) => ({ value: k, label })),
          ]}
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E3E9E4] rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-right">
          <thead className="bg-[#F5F7F5] text-xs text-[#758078] border-b border-[#E3E9E4]">
            <tr>
              <th className="p-3">رقم الطلب</th>
              <th className="p-3">العميل</th>
              <th className="p-3">الهاتف</th>
              <th className="p-3">الأصناف</th>
              <th className="p-3">الحالة</th>
              <th className="p-3">التاريخ</th>
              <th className="p-3">عرض</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E3E9E4]">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#758078]">جاري التحميل...</td>
              </tr>
            ) : quotations?.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[#758078]">لا توجد طلبات مطابقة</td>
              </tr>
            ) : (
              quotations?.map((q) => (
                <tr key={q._id} className="hover:bg-[#F5F7F5]/60">
                  <td className="p-3 font-bold text-[#145333] ltr-num">{q.quotationNumber}</td>
                  <td className="p-3">
                    <div className="font-semibold">{q.customerSnapshot.fullName}</div>
                    {q.customerSnapshot.companyName && (
                      <div className="text-xs text-[#758078]">{q.customerSnapshot.companyName}</div>
                    )}
                  </td>
                  <td className="p-3 ltr-num text-xs">{q.customerSnapshot.phone}</td>
                  <td className="p-3">{q.items.length}</td>
                  <td className="p-3">
                    <span className="px-2.5 py-1 rounded bg-[#EAF2ED] text-[#145333] text-xs font-semibold">
                      {statusLabels[q.status] || q.status}
                    </span>
                  </td>
                  <td className="p-3 text-xs text-[#758078] ltr-num">
                    {new Date(q.createdAt).toLocaleDateString('ar-EG')}
                  </td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={() => openDetail(q)}
                      className="p-1.5 rounded hover:bg-[#EAF2ED] text-[#145333]"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E3E9E4] pb-3">
              <div>
                <h2 className="text-lg font-bold ltr-num">{selected.quotationNumber}</h2>
                <span className="text-xs text-[#758078]">
                  {new Date(selected.createdAt).toLocaleString('ar-EG')}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="p-2 rounded border border-[#E3E9E4] hover:bg-[#F5F7F5]"
                  title="طباعة"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <a
                  href={`https://wa.me/${selected.customerSnapshot.phone.replace(/\D/g, '')}?text=${encodeURIComponent(
                    `مرحباً ${selected.customerSnapshot.fullName}، بخصوص طلب عرض السعر رقم ${selected.quotationNumber} من MGD Chemicals & Solvents.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#145333] text-white text-xs font-semibold"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>واتساب العميل</span>
                </a>
                <button type="button" onClick={() => setSelected(null)}>
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-[#F5F7F5] p-4 rounded-lg">
              <div>العميل: <strong>{selected.customerSnapshot.fullName}</strong></div>
              <div>الهاتف: <strong className="ltr-num">{selected.customerSnapshot.phone}</strong></div>
              {selected.customerSnapshot.companyName && (
                <div>الشركة: <strong>{selected.customerSnapshot.companyName}</strong></div>
              )}
              {selected.customerSnapshot.governorate && (
                <div>المحافظة: <strong>{selected.customerSnapshot.governorate}</strong></div>
              )}
              {selected.generalNotes && (
                <div className="sm:col-span-2 text-xs text-[#758078]">
                  ملاحظات العميل: {selected.generalNotes}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h3 className="text-sm font-bold">المنتجات المطلوبة</h3>
              <div className="border border-[#E3E9E4] rounded-lg divide-y divide-[#E3E9E4] text-sm">
                {selected.items.map((item, idx) => (
                  <div key={idx} className="p-3 flex justify-between items-center">
                    <div>
                      <div className="font-semibold">{item.productSnapshot.nameAr}</div>
                      <div className="text-xs text-[#758078] ltr-num">SKU: {item.productSnapshot.sku}</div>
                      {item.productNotes && (
                        <div className="text-xs text-amber-700 mt-1">ملاحظة: {item.productNotes}</div>
                      )}
                    </div>
                    <div className="text-left text-xs">
                      <span className="font-bold text-[#145333] text-sm">{item.quantity}</span> × {item.packagingOption}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Update Status */}
            <div className="border-t border-[#E3E9E4] pt-4 space-y-3 text-sm">
              <h3 className="font-bold">تحديث الحالة والملاحظات الداخلية</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <CustomSelect
                  value={newStatus}
                  onChange={(val) => setNewStatus(val as QuotationStatus)}
                  ariaLabel="تغيير حالة الطلب"
                  options={Object.entries(statusLabels).map(([k, label]) => ({ value: k, label }))}
                />
                <input
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="ملاحظة التغيير (تُسجل في السجل)"
                  className="bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2"
                />
              </div>
              <textarea
                rows={2}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="ملاحظات داخلية لفريق المبيعات..."
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg p-2.5 text-xs"
              />
              <button
                type="button"
                disabled={updateStatusMutation.isPending}
                onClick={() => updateStatusMutation.mutate()}
                className="px-5 py-2 rounded-lg bg-[#145333] text-white font-semibold text-xs"
              >
                حفظ التحديث
              </button>
            </div>

            {/* History */}
            <div className="border-t border-[#E3E9E4] pt-4 space-y-2">
              <h3 className="text-xs font-bold text-[#758078]">سجل الحالات</h3>
              <div className="space-y-1.5 text-xs">
                {selected.statusHistory.map((h, i) => (
                  <div key={i} className="flex justify-between text-[#758078] bg-[#F5F7F5] px-3 py-1.5 rounded">
                    <span>
                      <strong className="text-[#202B25]">{statusLabels[h.status] || h.status}</strong>
                      {h.note ? ` — ${h.note}` : ''} ({h.changedByName})
                    </span>
                    <span className="ltr-num">{new Date(h.changedAt).toLocaleString('ar-EG')}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
