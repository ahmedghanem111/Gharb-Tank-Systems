import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { QuotationRecord } from '../../types';

interface OverviewResponse {
  stats: {
    totalProducts: number;
    activeProducts: number;
    inactiveProducts: number;
    totalCategories: number;
    totalQuotations: number;
    newQuotations: number;
    pendingQuotations: number;
    processedQuotations: number;
  };
  recentQuotations: QuotationRecord[];
  mostRequestedProducts: Array<{
    _id: string;
    nameAr: string;
    sku: string;
    requestCount: number;
    totalQuantity: number;
  }>;
}

export const AdminOverviewPage: React.FC = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: OverviewResponse }>('/admin/overview', {
        isAdmin: true,
      });
      return res.data;
    },
  });

  if (isLoading) {
    return <div className="text-sm text-[#758078]">جاري تحميل الإحصائيات...</div>;
  }

  const stats = data?.stats;

  const cards = [
    { label: 'إجمالي المنتجات', value: stats?.totalProducts ?? 0 },
    { label: 'المنتجات النشطة', value: stats?.activeProducts ?? 0 },
    { label: 'المنتجات غير النشطة', value: stats?.inactiveProducts ?? 0 },
    { label: 'إجمالي الأقسام', value: stats?.totalCategories ?? 0 },
    { label: 'إجمالي طلبات التسعير', value: stats?.totalQuotations ?? 0 },
    { label: 'طلبات جديدة', value: stats?.newQuotations ?? 0 },
    { label: 'بانتظار المتابعة / واتساب', value: stats?.pendingQuotations ?? 0 },
    { label: 'طلبات تمت معالجتها', value: stats?.processedQuotations ?? 0 },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-[#202B25]">نظرة عامة</h1>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {cards.map((c, idx) => (
          <div key={idx} className="bg-white border border-[#E3E9E4] rounded-xl p-5">
            <div className="text-xs text-[#758078]">{c.label}</div>
            <div className="text-2xl font-extrabold text-[#145333] mt-1 ltr-num">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Recent Quotations */}
        <div className="lg:col-span-7 bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#202B25]">أحدث طلبات عروض الأسعار</h2>
            <Link to="/admin/quotations" className="text-xs font-semibold text-[#145333] hover:underline">
              عرض الكل
            </Link>
          </div>
          {data?.recentQuotations.length === 0 ? (
            <p className="text-sm text-[#758078]">لا توجد طلبات عروض أسعار مسجلة بعد.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="text-xs text-[#758078] border-b border-[#E3E9E4]">
                  <tr>
                    <th className="pb-2">المرجع</th>
                    <th className="pb-2">العميل</th>
                    <th className="pb-2">الأصناف</th>
                    <th className="pb-2">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E9E4]">
                  {data?.recentQuotations.map((q) => (
                    <tr key={q._id}>
                      <td className="py-2.5 font-semibold text-[#145333] ltr-num">{q.quotationNumber}</td>
                      <td className="py-2.5">{q.customerSnapshot.fullName}</td>
                      <td className="py-2.5">{q.items.length}</td>
                      <td className="py-2.5 text-xs">{q.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Most Requested Products */}
        <div className="lg:col-span-5 bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#202B25]">المنتجات الأكثر طلباً</h2>
          {data?.mostRequestedProducts.length === 0 ? (
            <p className="text-sm text-[#758078]">لا توجد بيانات طلبات كافية بعد.</p>
          ) : (
            <div className="space-y-3">
              {data?.mostRequestedProducts.map((p) => (
                <div key={p._id} className="flex items-center justify-between text-sm border-b border-[#E3E9E4] pb-2">
                  <div>
                    <div className="font-semibold text-[#202B25]">{p.nameAr}</div>
                    <div className="text-xs text-[#758078] ltr-num">{p.sku}</div>
                  </div>
                  <div className="text-left text-xs">
                    <span className="font-bold text-[#145333]">{p.requestCount}</span> طلب
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
