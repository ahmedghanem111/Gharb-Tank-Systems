import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { LayoutGrid, List, Search, SlidersHorizontal } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { PaginationInfo, Product } from '../../types';
import { usePublicBrands, usePublicCategories } from '../../hooks/useSettings';
import { ProductCard } from '../../components/products/ProductCard';
import { CustomSelect } from '../../components/ui/CustomSelect';

export const ProductsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';
  const brand = searchParams.get('brand') || '';
  const availability = searchParams.get('availability') || '';
  const sort = searchParams.get('sort') || 'newest';
  const page = parseInt(searchParams.get('page') || '1', 10);

  const [searchInput, setSearchInput] = useState(search);

  const { data: categories } = usePublicCategories();
  const { data: brands } = usePublicBrands();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-products', { search, category, brand, availability, sort, page }],
    queryFn: async () => {
      const qs = new URLSearchParams({
        page: String(page),
        limit: '12',
        sort,
      });
      if (search) qs.set('search', search);
      if (category) qs.set('category', category);
      if (brand) qs.set('brand', brand);
      if (availability) qs.set('availability', availability);

      return apiRequest<{ success: boolean; data: Product[]; pagination: PaginationInfo }>(
        `/public/products?${qs.toString()}`
      );
    },
  });

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateParam('search', searchInput.trim());
  };

  const resetFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#202B25]">جميع المنتجات</h1>
        <p className="text-sm text-[#758078] mt-1">
          تصفح الكتالوج الكامل للمذيبات والمواد الكيميائية والتنر والدهانات والزيوت
        </p>
      </div>

      {/* Filters & Controls */}
      <div className="bg-white border border-[#E3E9E4] rounded-lg p-4 mb-6 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
            <div className="relative flex-1">
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="ابحث بالاسم العربي أو الإنجليزي أو كود المنتج (SKU)..."
                className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg pr-3 pl-9 py-2.5 text-sm focus:outline-none focus:border-[#145333]"
              />
              <Search className="w-4 h-4 text-[#758078] absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white text-sm font-semibold transition"
            >
              بحث
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <CustomSelect
              value={category}
              onChange={(val) => updateParam('category', val)}
              ariaLabel="تصفية حسب القسم"
              className="min-w-36"
              options={[
                { value: '', label: 'كل الأقسام' },
                ...(categories?.map((c) => ({ value: c.slug, label: c.nameAr })) || []),
              ]}
            />

            <CustomSelect
              value={brand}
              onChange={(val) => updateParam('brand', val)}
              ariaLabel="تصفية حسب العلامة التجارية"
              className="min-w-44"
              options={[
                { value: '', label: 'كل العلامات التجارية' },
                ...(brands?.map((b) => ({ value: b.slug, label: b.nameAr })) || []),
              ]}
            />

            <CustomSelect
              value={availability}
              onChange={(val) => updateParam('availability', val)}
              ariaLabel="تصفية حسب التوافر"
              className="min-w-40"
              options={[
                { value: '', label: 'كل حالات التوافر' },
                { value: 'in_stock', label: 'متوفر' },
                { value: 'upon_request', label: 'حسب الطلب' },
                { value: 'out_of_stock', label: 'غير متوفر حالياً' },
              ]}
            />

            <CustomSelect
              value={sort}
              onChange={(val) => updateParam('sort', val)}
              ariaLabel="ترتيب المنتجات"
              className="min-w-36"
              options={[
                { value: 'newest', label: 'الأحدث' },
                { value: 'name_asc', label: 'الاسم (أ - ي)' },
                { value: 'name_desc', label: 'الاسم (ي - أ)' },
                { value: 'oldest', label: 'الأقدم' },
              ]}
            />

            <div className="flex items-center border border-[#E3E9E4] rounded-lg overflow-hidden">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`p-2.5 ${viewMode === 'grid' ? 'bg-[#145333] text-white' : 'bg-white text-[#758078]'}`}
                aria-label="عرض شبكي"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`p-2.5 ${viewMode === 'list' ? 'bg-[#145333] text-white' : 'bg-white text-[#758078]'}`}
                aria-label="عرض قائمة"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {(search || category || brand || availability) && (
          <div className="flex items-center justify-between pt-2 border-t border-[#E3E9E4] text-xs">
            <span className="text-[#758078] flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              النتائج: {data?.pagination.total ?? 0} منتج
            </span>
            <button type="button" onClick={resetFilters} className="text-red-600 font-semibold hover:underline">
              إعادة ضبط الفلاتر
            </button>
          </div>
        )}
      </div>

      {/* Results */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-80 bg-white border border-[#E3E9E4] rounded-lg animate-pulse" />
          ))}
        </div>
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-lg text-center text-sm">
          تعذر تحميل المنتجات حالياً. يرجى المحاولة مرة أخرى.
        </div>
      ) : data?.data.length === 0 ? (
        <div className="bg-white border border-[#E3E9E4] rounded-lg p-12 text-center space-y-3">
          <p className="text-base font-semibold text-[#202B25]">لا توجد منتجات مطابقة لبحثك</p>
          <p className="text-sm text-[#758078]">جرب تغيير كلمات البحث أو إزالة بعض الفلاتر.</p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-lg bg-[#145333] text-white text-sm font-semibold"
          >
            عرض جميع المنتجات
          </button>
        </div>
      ) : (
        <>
          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6'
                : 'space-y-4'
            }
          >
            {data?.data.map((product) => (
              <ProductCard key={product._id} product={product} viewMode={viewMode} />
            ))}
          </div>

          {/* Pagination */}
          {data && data.pagination.totalPages > 1 && (
            <div className="flex justify-center items-center gap-2 mt-10">
              {Array.from({ length: data.pagination.totalPages }).map((_, idx) => {
                const p = idx + 1;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => updateParam('page', String(p))}
                    className={`w-9 h-9 rounded-lg text-sm font-semibold transition ${
                      p === page
                        ? 'bg-[#145333] text-white'
                        : 'bg-white border border-[#E3E9E4] text-[#202B25] hover:bg-[#EAF2ED]'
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
  );
};
