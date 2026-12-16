import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Category, PaginationInfo, Product } from '../../types';
import { ProductCard } from '../../components/products/ProductCard';
import { CustomSelect } from '../../components/ui/CustomSelect';

export const CategoryPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const { data: category, isLoading: catLoading, isError: catError } = useQuery({
    queryKey: ['public-category', slug],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: Category }>(`/public/categories/${slug}`);
      return res.data;
    },
    enabled: !!slug,
  });

  const { data: productsData, isLoading: prodLoading } = useQuery({
    queryKey: ['category-products', slug, search, sort, page],
    queryFn: async () => {
      const qs = new URLSearchParams({
        category: slug || '',
        page: String(page),
        limit: '12',
        sort,
      });
      if (search.trim()) qs.set('search', search.trim());
      return apiRequest<{ success: boolean; data: Product[]; pagination: PaginationInfo }>(
        `/public/products?${qs.toString()}`
      );
    },
    enabled: !!slug,
  });

  if (catLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-48 bg-white border border-[#E3E9E4] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (catError || !category) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#202B25]">القسم غير موجود</h1>
        <Link to="/products" className="inline-block px-5 py-2.5 bg-[#145333] text-white rounded-lg text-sm font-semibold">
          تصفح جميع المنتجات
        </Link>
      </div>
    );
  }

  return (
    <div>
      {/* Category Banner */}
      <section className="relative bg-[#0D3828] text-white overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-25"
          style={{ backgroundImage: `url('${category.image || '/images/cat-chemicals.png'}')` }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="text-xs text-emerald-200 mb-3 flex items-center gap-2">
            <Link to="/" className="hover:underline">الرئيسية</Link>
            <span>/</span>
            <Link to="/products" className="hover:underline">المنتجات</Link>
            <span>/</span>
            <span>{category.nameAr}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold">{category.nameAr}</h1>
          <p className="text-xs text-emerald-200 ltr-num mt-1">{category.nameEn}</p>
          {category.descriptionAr && (
            <p className="text-sm sm:text-base text-emerald-100/90 mt-3 max-w-2xl leading-relaxed">
              {category.descriptionAr}
            </p>
          )}
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {/* Search & Sort */}
        <div className="bg-white border border-[#E3E9E4] rounded-lg p-4 mb-6 flex flex-col sm:flex-row gap-3 justify-between">
          <div className="relative flex-1 max-w-md">
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={`ابحث داخل قسم ${category.nameAr}...`}
              className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg pr-3 pl-9 py-2 text-sm"
            />
            <Search className="w-4 h-4 text-[#758078] absolute left-3 top-1/2 -translate-y-1/2" />
          </div>
          <CustomSelect
            value={sort}
            onChange={(val) => setSort(val)}
            ariaLabel="ترتيب المنتجات"
            className="min-w-40"
            options={[
              { value: 'newest', label: 'الأحدث' },
              { value: 'name_asc', label: 'الاسم (أ - ي)' },
              { value: 'name_desc', label: 'الاسم (ي - أ)' },
            ]}
          />
        </div>

        {prodLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-80 bg-white border border-[#E3E9E4] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : productsData?.data.length === 0 ? (
          <div className="bg-white border border-[#E3E9E4] rounded-lg p-12 text-center text-sm text-[#758078]">
            لا توجد منتجات متاحة في هذا القسم حالياً.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {productsData?.data.map((product) => (
                <ProductCard key={product._id} product={product} />
              ))}
            </div>

            {productsData && productsData.pagination.totalPages > 1 && (
              <div className="flex justify-center gap-2 mt-10">
                {Array.from({ length: productsData.pagination.totalPages }).map((_, idx) => {
                  const p = idx + 1;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      className={`w-9 h-9 rounded-lg text-sm font-semibold ${
                        p === page
                          ? 'bg-[#145333] text-white'
                          : 'bg-white border border-[#E3E9E4] text-[#202B25]'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
