import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../api/client';
import { useToast } from '../../context/ToastContext';

interface CustomerItem {
  _id: string;
  fullName: string;
  phone: string;
  companyName?: string;
  email?: string;
  governorate?: string;
  quotationsCount: number;
  internalNotes?: string;
}

interface ContactMsg {
  _id: string;
  fullName: string;
  phone: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export const AdminCustomersPage: React.FC = () => {
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [tab, setTab] = useState<'customers' | 'messages'>('customers');
  const [search, setSearch] = useState('');

  const { data: customers } = useQuery({
    queryKey: ['admin-customers', search],
    queryFn: async () => {
      const qs = search ? `?search=${encodeURIComponent(search)}` : '';
      const res = await apiRequest<{ success: boolean; data: CustomerItem[] }>(`/admin/customers${qs}`, {
        isAdmin: true,
      });
      return res.data;
    },
  });

  const { data: messages } = useQuery({
    queryKey: ['admin-contact-messages'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: ContactMsg[] }>('/admin/contact-messages', {
        isAdmin: true,
      });
      return res.data;
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id: string) =>
      apiRequest(`/admin/contact-messages/${id}/read`, { method: 'PATCH', isAdmin: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-contact-messages'] });
      showToast('تم تحديد الرسالة كمقروءة');
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold text-[#202B25]">العملاء ورسائل التواصل</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab('customers')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold ${
              tab === 'customers' ? 'bg-[#145333] text-white' : 'bg-white border border-[#E3E9E4]'
            }`}
          >
            العملاء ({customers?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('messages')}
            className={`px-4 py-2 rounded-lg text-xs font-semibold ${
              tab === 'messages' ? 'bg-[#145333] text-white' : 'bg-white border border-[#E3E9E4]'
            }`}
          >
            رسائل التواصل ({messages?.length || 0})
          </button>
        </div>
      </div>

      {tab === 'customers' ? (
        <div className="space-y-4">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم العميل أو الهاتف أو الشركة..."
            className="w-full sm:w-80 bg-white border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm"
          />
          <div className="bg-white border border-[#E3E9E4] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-right">
              <thead className="bg-[#F5F7F5] text-xs text-[#758078] border-b border-[#E3E9E4]">
                <tr>
                  <th className="p-3">الاسم</th>
                  <th className="p-3">الهاتف</th>
                  <th className="p-3">الشركة</th>
                  <th className="p-3">المحافظة</th>
                  <th className="p-3">عدد الطلبات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E9E4]">
                {customers?.map((c) => (
                  <tr key={c._id}>
                    <td className="p-3 font-semibold">{c.fullName}</td>
                    <td className="p-3 ltr-num text-xs">{c.phone}</td>
                    <td className="p-3 text-xs">{c.companyName || '—'}</td>
                    <td className="p-3 text-xs">{c.governorate || '—'}</td>
                    <td className="p-3 font-bold text-[#145333] ltr-num">{c.quotationsCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {messages?.map((m) => (
            <div key={m._id} className="bg-white border border-[#E3E9E4] rounded-xl p-5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm">{m.subject}</div>
                {!m.isRead && (
                  <button
                    type="button"
                    onClick={() => markReadMutation.mutate(m._id)}
                    className="text-xs px-3 py-1 rounded bg-[#EAF2ED] text-[#145333] font-semibold"
                  >
                    تحديد كمقروء
                  </button>
                )}
              </div>
              <p className="text-sm text-[#758078]">{m.message}</p>
              <div className="text-xs text-[#758078] flex gap-4 pt-1">
                <span>من: {m.fullName}</span>
                <span className="ltr-num">{m.phone}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
