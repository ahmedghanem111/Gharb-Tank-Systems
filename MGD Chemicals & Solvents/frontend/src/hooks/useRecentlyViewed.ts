import { useCallback, useState } from 'react';
import { Product } from '../types';

const RECENT_KEY = 'mgd_recently_viewed_v1';

export interface RecentProductSummary {
  _id: string;
  slug: string;
  nameAr: string;
  nameEn?: string;
  sku: string;
  image: string;
  categoryName?: string;
}

export function useRecentlyViewed() {
  const [recent, setRecent] = useState<RecentProductSummary[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const addViewedProduct = useCallback((product: Product) => {
    const img =
      product.images?.find((i) => i.isMain)?.url ||
      product.images?.[0]?.url ||
      '/images/cat-chemicals.png';
    const entry: RecentProductSummary = {
      _id: product._id,
      slug: product.slug,
      nameAr: product.nameAr,
      nameEn: product.nameEn,
      sku: product.sku,
      image: img,
      categoryName: product.category?.nameAr,
    };

    setRecent((prev) => {
      const filtered = prev.filter((p) => p._id !== entry._id);
      const updated = [entry, ...filtered].slice(0, 6);
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  }, []);

  return { recent, addViewedProduct };
}
