import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  FileDown,
  FilePlus2,
  Minus,
  Package,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Product } from '../../types';
import { useQuotationCart } from '../../context/QuotationCartContext';
import { useToast } from '../../context/ToastContext';
import { useRecentlyViewed } from '../../hooks/useRecentlyViewed';
import { ProductCard } from '../../components/products/ProductCard';

export const ProductDetailPage: React.FC = () => {
  const { slug, id } = useParams<{ slug: string; id?: string }>();
  const { addItem } = useQuotationCart();
  const { showToast } = useToast();
  const { recent, addViewedProduct } = useRecentlyViewed();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-product', id || slug],
    queryFn: async () => {
      const res = await apiRequest<{
        success: boolean;
        data: { product: Product; related: Product[] };
      }>(id ? `/public/products/id/${id}` : `/public/products/${slug}`);
      return res.data;
    },
    enabled: !!(id || slug),
  });

  const product = data?.product;
  const related = data?.related || [];
  const isImageDocument = (url: string) => /\.(jpe?g|png|webp)$/i.test(url.split('?')[0]);

  const [selectedImage, setSelectedImage] = useState<string>('');
  const [selectedPkgIndex, setSelectedPkgIndex] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);
  const [notes, setNotes] = useState<string>('');

  useEffect(() => {
    if (product) {
      const mainImg =
        product.images?.find((i) => i.isMain)?.url ||
        product.images?.[0]?.url ||
        '/images/cat-chemicals.png';
      setSelectedImage(mainImg);
      setSelectedPkgIndex(0);
      const firstPkg = product.packagingOptions?.[0];
      setQuantity(firstPkg?.minOrderQty ?? product.minimumOrderQuantity ?? 1);
      addViewedProduct(product);
    }
  }, [product, addViewedProduct]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-96 bg-white border border-[#E3E9E4] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#202B25]">المنتج غير موجود</h1>
        <Link to="/products" className="inline-block px-5 py-2.5 bg-[#145333] text-white rounded-lg text-sm font-semibold">
          العودة إلى المنتجات
        </Link>
      </div>
    );
  }

  const packagingList =
    product.packagingOptions?.length > 0
      ? product.packagingOptions
      : [{ labelAr: product.unit, unit: product.unit, minOrderQty: product.minimumOrderQuantity || 1 }];

  const activePkg = packagingList[selectedPkgIndex] || packagingList[0];
  const minQty = activePkg.minOrderQty || 1;

  const handlePkgChange = (idx: number) => {
    setSelectedPkgIndex(idx);
    const pkg = packagingList[idx];
    if (pkg && quantity < pkg.minOrderQty) {
      setQuantity(pkg.minOrderQty);
    }
  };

  const handleAddToCart = () => {
    if (quantity < minQty) {
      showToast(`الحد الأدنى للطلب هو ${minQty}`, 'error');
      return;
    }
    addItem(product, activePkg.labelAr, activePkg.unit, minQty, quantity, notes.trim());
    showToast(`تمت إضافة ${quantity} × ${product.nameAr} إلى سلة طلب عرض السعر`);
    setNotes('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-12">
      {/* Breadcrumbs */}
      <nav className="text-xs text-[#758078] flex flex-wrap items-center gap-2">
        <Link to="/" className="hover:text-[#145333]">الرئيسية</Link>
        <span>/</span>
        <Link to={`/categories/${product.category?.slug}`} className="hover:text-[#145333]">
          {product.category?.nameAr}
        </Link>
        <span>/</span>
        <span className="text-[#202B25] font-medium">{product.nameAr}</span>
      </nav>

      {/* Main Product Section */}
      <div className="bg-white border border-[#E3E9E4] rounded-xl p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Images Gallery */}
        <div className="lg:col-span-5 space-y-3">
          <div className="aspect-square rounded-lg overflow-hidden border border-[#E3E9E4] bg-[#F5F7F5]">
            <img
              src={selectedImage || '/images/cat-chemicals.png'}
              alt={product.nameAr}
              className="w-full h-full object-cover"
            />
          </div>
          {product.images?.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedImage(img.url)}
                  className={`w-16 h-16 rounded-md overflow-hidden border-2 shrink-0 ${
                    selectedImage === img.url ? 'border-[#145333]' : 'border-[#E3E9E4]'
                  }`}
                >
                  <img src={img.url} alt={img.alt || product.nameAr} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info & Quotation Controls */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-2 border-b border-[#E3E9E4] pb-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link
                to={`/categories/${product.category?.slug}`}
                className="px-2.5 py-1 rounded bg-[#EAF2ED] text-[#145333] font-semibold"
              >
                {product.category?.nameAr}
              </Link>
              <span className="px-2.5 py-1 rounded bg-[#F5F7F5] text-[#758078] ltr-num">
                SKU: {product.sku}
              </span>
              {product.brand && (
                <span className="px-2.5 py-1 rounded bg-[#F5F7F5] text-[#202B25]">
                  {product.brand.nameAr}
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#202B25]">{product.nameAr}</h1>
            {product.nameEn && <p className="text-sm text-[#758078] ltr-num">{product.nameEn}</p>}
          </div>

          <p className="text-sm sm:text-base text-[#202B25] leading-relaxed">{product.descriptionAr}</p>

          {/* Price Visibility */}
          <div className="bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs text-[#758078] block">حالة التسعير</span>
              <span className="text-base font-bold text-[#145333]">
                {product.pricingMode === 'public' && product.price != null
                  ? `${product.price.toLocaleString('en-US')} ${product.currency === 'EGP' ? 'ج.م' : product.currency} / ${product.unit}`
                  : 'تسعير مخصص حسب الكمية (طلب عرض سعر)'}
              </span>
            </div>
            {product.showAvailability && (
              <span className="text-xs font-semibold px-3 py-1.5 rounded bg-white border border-[#E3E9E4] text-[#202B25]">
                {product.availability === 'in_stock'
                  ? 'متوفر في المخزون'
                  : product.availability === 'upon_request'
                  ? 'متوفر حسب الطلب'
                  : 'غير متوفر حالياً'}
              </span>
            )}
          </div>

          {/* Packaging & Quantity Selector */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-[#202B25] mb-2">
                اختر حجم العبوة / الوحدة:
              </label>
              <div className="flex flex-wrap gap-2">
                {packagingList.map((pkg, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handlePkgChange(idx)}
                    className={`px-4 py-2 rounded-lg border text-sm font-medium flex items-center gap-2 transition ${
                      selectedPkgIndex === idx
                        ? 'border-[#145333] bg-[#EAF2ED] text-[#145333]'
                        : 'border-[#E3E9E4] bg-white text-[#202B25] hover:bg-[#F5F7F5]'
                    }`}
                  >
                    {selectedPkgIndex === idx && <Check className="w-4 h-4" />}
                    <span>{pkg.labelAr}</span>
                  </button>
                ))}
              </div>
              <p className="text-xs text-[#758078] mt-1.5">
                الحد الأدنى للطلب لهذه العبوة: <strong className="text-[#202B25]">{minQty}</strong> ({activePkg.unit})
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-[#202B25] mb-1.5">الكمية المطلوبة</label>
                <div className="flex items-center border border-[#E3E9E4] rounded-lg overflow-hidden w-fit">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(minQty, q - 1))}
                    className="p-2.5 bg-[#F5F7F5] hover:bg-[#EAF2ED] text-[#202B25]"
                    aria-label="إنقاص الكمية"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={minQty}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(minQty, parseInt(e.target.value || String(minQty), 10)))}
                    className="w-20 text-center py-2 text-sm font-bold focus:outline-none ltr-num"
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    className="p-2.5 bg-[#F5F7F5] hover:bg-[#EAF2ED] text-[#202B25]"
                    aria-label="زيادة الكمية"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-[#202B25] mb-1.5">
                  ملاحظات خاصة بالمنتج (اختياري)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مثال: مواصفات تعبئة أو توريد محددة"
                  className="w-full bg-[#F5F7F5] border border-[#E3E9E4] rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={handleAddToCart}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-[#145333] hover:bg-[#0D3828] text-white font-bold text-sm transition"
              >
                <FilePlus2 className="w-5 h-5" />
                <span>إضافة إلى طلب عرض السعر</span>
              </button>
              <Link
                to="/cart"
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg border border-[#145333] text-[#145333] hover:bg-[#EAF2ED] font-semibold text-sm transition"
              >
                <Package className="w-4 h-4" />
                <span>مراجعة سلة التسعير</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Specifications, Safety & Documents */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Technical Specifications */}
        {product.specifications?.length > 0 && (
          <div className="lg:col-span-7 bg-white border border-[#E3E9E4] rounded-xl p-6">
            <h2 className="text-lg font-bold text-[#202B25] mb-4">المواصفات الفنية</h2>
            <div className="divide-y divide-[#E3E9E4] border border-[#E3E9E4] rounded-lg overflow-hidden">
              {product.specifications.map((spec, i) => (
                <div key={i} className="grid grid-cols-2 bg-white odd:bg-[#F5F7F5]/60 px-4 py-3 text-sm">
                  <span className="font-semibold text-[#758078]">{spec.keyAr}</span>
                  <span className="text-[#202B25] font-medium">{spec.valueAr}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Documents & Safety */}
        <div className="lg:col-span-5 space-y-6">
          {(product.technicalDocuments?.length > 0 || product.safetyDocuments?.length > 0) && (
            <div className="bg-white border border-[#E3E9E4] rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-bold text-[#202B25]">النشرات الفنية وبيانات السلامة</h2>
              <div className="space-y-2.5">
                {product.technicalDocuments?.map((doc, idx) => (
                  <a
                    key={`tds-${idx}`}
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 rounded-lg border border-[#E3E9E4] hover:bg-[#EAF2ED] transition text-sm"
                  >
                    {isImageDocument(doc.url) ? (
                      <span className="flex items-center gap-3 min-w-0"><img src={doc.url} alt={doc.title} className="w-16 h-16 rounded object-cover" /><span className="font-medium text-[#202B25] truncate">TDS — {doc.title}</span></span>
                    ) : <><span className="font-medium text-[#202B25]">TDS — {doc.title}</span><FileDown className="w-4 h-4 text-[#145333]" /></>}
                  </a>
                ))}
                {product.safetyDocuments?.map((doc, idx) => (
                  <a
                    key={`sds-${idx}`}
                    href={doc.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 rounded-lg border border-[#E3E9E4] hover:bg-[#EAF2ED] transition text-sm"
                  >
                    {isImageDocument(doc.url) ? (
                      <span className="flex items-center gap-3 min-w-0"><img src={doc.url} alt={doc.title} className="w-16 h-16 rounded object-cover" /><span className="font-medium text-[#202B25] truncate">SDS / MSDS — {doc.title}</span></span>
                    ) : <><span className="font-medium text-[#202B25]">SDS / MSDS — {doc.title}</span><FileDown className="w-4 h-4 text-[#145333]" /></>}
                  </a>
                ))}
              </div>
            </div>
          )}

          {product.safetyInfoAr && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-base">
                <ShieldAlert className="w-5 h-5" />
                <h2>إرشادات السلامة والتداول</h2>
              </div>
              <p className="text-sm text-amber-900/90 leading-relaxed">{product.safetyInfoAr}</p>
            </div>
          )}

          {!product.safetyInfoAr &&
            product.technicalDocuments?.length === 0 &&
            product.safetyDocuments?.length === 0 && (
              <div className="bg-white border border-[#E3E9E4] rounded-xl p-6 flex items-start gap-3 text-sm text-[#758078]">
                <AlertTriangle className="w-5 h-5 text-[#145333] shrink-0 mt-0.5" />
                <p>لطلب النشرة الفنية (TDS) أو نشرة السلامة (SDS) الخاصة بهذا المنتج، يرجى إضافته إلى طلب عرض السعر والتواصل معنا.</p>
              </div>
            )}
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="space-y-5">
          <h2 className="text-xl font-bold text-[#202B25]">منتجات ذات صلة</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recent.filter((r) => r._id !== product._id).length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[#202B25]">تمت مشاهدتها مؤخراً</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {recent
              .filter((r) => r._id !== product._id)
              .map((r) => (
                <Link
                  key={r._id}
                  to={`/products/${r.slug}/${r._id}`}
                  className="bg-white border border-[#E3E9E4] rounded-lg overflow-hidden hover:border-[#145333] transition"
                >
                  <div className="h-28 bg-[#F5F7F5]">
                    <img src={r.image} alt={r.nameAr} className="w-full h-full object-cover" loading="lazy" />
                  </div>
                  <div className="p-2.5">
                    <div className="text-xs font-bold text-[#202B25] line-clamp-1">{r.nameAr}</div>
                    <div className="text-[11px] text-[#758078] ltr-num mt-0.5">{r.sku}</div>
                  </div>
                </Link>
              ))}
          </div>
        </section>
      )}
    </div>
  );
};
