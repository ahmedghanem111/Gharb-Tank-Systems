import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, FilePlus2, Package } from 'lucide-react';
import { Product } from '../../types';
import { useQuotationCart } from '../../context/QuotationCartContext';
import { useToast } from '../../context/ToastContext';

interface ProductCardProps {
  product: Product;
  viewMode?: 'grid' | 'list';
}

const availabilityLabels: Record<Product['availability'], { label: string; classes: string }> = {
  in_stock: { label: 'متوفر', classes: 'bg-[#EAF2ED] text-[#145333]' },
  upon_request: { label: 'حسب الطلب', classes: 'bg-amber-50 text-amber-800' },
  out_of_stock: { label: 'غير متوفر حالياً', classes: 'bg-red-50 text-red-700' },
};

export const ProductCard: React.FC<ProductCardProps> = ({ product, viewMode = 'grid' }) => {
  const { addItem } = useQuotationCart();
  const { showToast } = useToast();

  const mainImage =
    product.images?.find((img) => img.isMain)?.url ||
    product.images?.[0]?.url ||
    '/images/cat-chemicals.png';

  const defaultPackaging = product.packagingOptions?.[0] || {
    labelAr: product.unit,
    unit: product.unit,
    minOrderQty: product.minimumOrderQuantity || 1,
  };

  const handleQuickAdd = () => {
    addItem(
      product,
      defaultPackaging.labelAr,
      defaultPackaging.unit,
      defaultPackaging.minOrderQty,
      defaultPackaging.minOrderQty
    );
    showToast(`تمت إضافة "${product.nameAr}" إلى طلب عرض السعر`);
  };

  const avail = availabilityLabels[product.availability] || availabilityLabels.in_stock;

  if (viewMode === 'list') {
    return (
      <div className="bg-white border border-[#E3E9E4] rounded-lg p-4 flex flex-col sm:flex-row gap-4 hover:border-[#145333]/50 transition">
        <Link to={`/products/${product.slug}/${product._id}`} className="w-full sm:w-44 h-36 shrink-0 rounded-md overflow-hidden bg-[#F5F7F5]">
          <img src={mainImage} alt={product.nameAr} className="w-full h-full object-cover" loading="lazy" />
        </Link>
        <div className="flex-1 flex flex-col justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <span className="text-xs font-semibold text-[#145333] bg-[#EAF2ED] px-2.5 py-0.5 rounded">
                {product.category?.nameAr}
              </span>
              <span className="text-xs text-[#758078] ltr-num">SKU: {product.sku}</span>
            </div>
            <Link to={`/products/${product.slug}/${product._id}`} className="block">
              <h3 className="text-base font-bold text-[#202B25] hover:text-[#145333] transition">
                {product.nameAr}
              </h3>
              {product.nameEn && (
                <p className="text-xs text-[#758078] ltr-num mt-0.5">{product.nameEn}</p>
              )}
            </Link>
            <p className="text-sm text-[#758078] mt-2 line-clamp-2">{product.descriptionAr}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E3E9E4]">
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#202B25]">
              <span className="inline-flex items-center gap-1">
                <Package className="w-3.5 h-3.5 text-[#145333]" />
                الوحدة: {product.unit}
              </span>
              {product.showAvailability && (
                <span className={`px-2 py-0.5 rounded font-medium ${avail.classes}`}>{avail.label}</span>
              )}
              <span className="text-[#758078]">
                {product.pricingMode === 'public' && product.price != null
                  ? `${product.price.toLocaleString('en-US')} ${product.currency === 'EGP' ? 'ج.م' : product.currency}`
                  : 'التسعير عند الطلب'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Link
                to={`/products/${product.slug}/${product._id}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-[#E3E9E4] text-xs font-semibold text-[#202B25] hover:bg-[#F5F7F5]"
              >
                <Eye className="w-3.5 h-3.5" />
                عرض التفاصيل
              </Link>
              <button
                type="button"
                onClick={handleQuickAdd}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#145333] hover:bg-[#0D3828] text-white text-xs font-semibold transition"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                أضف لطلب التسعير
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#E3E9E4] rounded-lg overflow-hidden flex flex-col hover:border-[#145333]/50 transition shadow-2xs">
      <Link to={`/products/${product.slug}/${product._id}`} className="block relative h-48 bg-[#F5F7F5] overflow-hidden">
        <img
          src={mainImage}
          alt={product.nameAr}
          className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
          loading="lazy"
        />
        {product.showAvailability && (
          <span className={`absolute top-2.5 right-2.5 text-xs font-semibold px-2.5 py-0.5 rounded ${avail.classes}`}>
            {avail.label}
          </span>
        )}
      </Link>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
            <span className="font-semibold text-[#145333] bg-[#EAF2ED] px-2 py-0.5 rounded">
              {product.category?.nameAr}
            </span>
            <span className="text-[#758078] ltr-num">{product.sku}</span>
          </div>

          <Link to={`/products/${product.slug}/${product._id}`}>
            <h3 className="text-base font-bold text-[#202B25] hover:text-[#145333] transition line-clamp-1">
              {product.nameAr}
            </h3>
            {product.nameEn && (
              <p className="text-xs text-[#758078] ltr-num mt-0.5 line-clamp-1">{product.nameEn}</p>
            )}
          </Link>

          <p className="text-xs text-[#758078] mt-2 line-clamp-2 leading-relaxed">
            {product.descriptionAr}
          </p>

          {product.specifications?.length > 0 && (
            <div className="mt-2.5 pt-2 border-t border-[#E3E9E4] space-y-1">
              {product.specifications.slice(0, 2).map((spec, idx) => (
                <div key={idx} className="flex justify-between text-xs">
                  <span className="text-[#758078]">{spec.keyAr}:</span>
                  <span className="font-medium text-[#202B25]">{spec.valueAr}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-[#E3E9E4] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#758078]">
              الوحدة: <strong className="text-[#202B25]">{product.unit}</strong>
            </span>
            <span className="font-semibold text-[#145333]">
              {product.pricingMode === 'public' && product.price != null
                ? `${product.price.toLocaleString('en-US')} ${product.currency === 'EGP' ? 'ج.م' : product.currency}`
                : 'تسعير عند الطلب'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <Link
              to={`/products/${product.slug}/${product._id}`}
              className="inline-flex items-center justify-center gap-1 py-2 px-2.5 rounded-md border border-[#E3E9E4] text-xs font-semibold text-[#202B25] hover:bg-[#F5F7F5] transition"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>التفاصيل</span>
            </Link>
            <button
              type="button"
              onClick={handleQuickAdd}
              className="inline-flex items-center justify-center gap-1 py-2 px-2.5 rounded-md bg-[#145333] hover:bg-[#0D3828] text-white text-xs font-semibold transition"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>طلب تسعير</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
