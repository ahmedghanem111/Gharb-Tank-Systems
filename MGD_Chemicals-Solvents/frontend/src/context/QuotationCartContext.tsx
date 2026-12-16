import React, { createContext, useContext, useEffect, useState } from 'react';
import { CartItem, Product } from '../types';

interface QuotationCartContextValue {
  items: CartItem[];
  generalNotes: string;
  setGeneralNotes: (notes: string) => void;
  totalItems: number;
  addItem: (
    product: Product,
    packagingOption: string,
    unit: string,
    minOrderQty: number,
    quantity: number,
    productNotes?: string
  ) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  updatePackaging: (itemId: string, packagingOption: string, unit: string, minOrderQty: number) => void;
  updateProductNotes: (itemId: string, notes: string) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
}

const CART_STORAGE_KEY = 'mgd_quotation_cart_v1';
const NOTES_STORAGE_KEY = 'mgd_quotation_notes_v1';

const QuotationCartContext = createContext<QuotationCartContextValue | undefined>(undefined);

export const QuotationCartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [generalNotes, setGeneralNotes] = useState<string>(() => {
    try {
      return localStorage.getItem(NOTES_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore storage quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, generalNotes);
    } catch {
      // ignore
    }
  }, [generalNotes]);

  const addItem = (
    product: Product,
    packagingOption: string,
    unit: string,
    minOrderQty: number,
    quantity: number,
    productNotes = ''
  ) => {
    const id = `${product._id}::${packagingOption}`;
    const mainImage =
      product.images?.find((img) => img.isMain)?.url ||
      product.images?.[0]?.url ||
      '/images/cat-chemicals.png';

    const safeQty = Math.max(minOrderQty, quantity);

    setItems((prev) => {
      const existing = prev.find((i) => i.id === id);
      if (existing) {
        return prev.map((i) =>
          i.id === id
            ? {
                ...i,
                quantity: i.quantity + safeQty,
                productNotes: productNotes || i.productNotes,
              }
            : i
        );
      }
      return [
        ...prev,
        {
          id,
          productId: product._id,
          slug: product.slug,
          nameAr: product.nameAr,
          nameEn: product.nameEn,
          sku: product.sku,
          image: mainImage,
          packagingOption,
          unit,
          minOrderQty,
          quantity: safeQty,
          availablePackaging:
            product.packagingOptions?.length > 0
              ? product.packagingOptions
              : [{ labelAr: product.unit, unit: product.unit, minOrderQty: product.minimumOrderQuantity }],
          productNotes,
          pricingMode: product.pricingMode,
          price: product.price,
          currency: product.currency,
        },
      ];
    });
  };

  const updateQuantity = (itemId: string, quantity: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        const safeQty = Math.max(item.minOrderQty || 1, quantity);
        return { ...item, quantity: safeQty };
      })
    );
  };

  const updatePackaging = (itemId: string, packagingOption: string, unit: string, minOrderQty: number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        return {
          ...item,
          id: `${item.productId}::${packagingOption}`,
          packagingOption,
          unit,
          minOrderQty,
          quantity: Math.max(minOrderQty, item.quantity),
        };
      })
    );
  };

  const updateProductNotes = (itemId: string, notes: string) => {
    setItems((prev) => prev.map((item) => (item.id === itemId ? { ...item, productNotes: notes } : item)));
  };

  const removeItem = (itemId: string) => {
    setItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const clearCart = () => {
    setItems([]);
    setGeneralNotes('');
  };

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <QuotationCartContext.Provider
      value={{
        items,
        generalNotes,
        setGeneralNotes,
        totalItems,
        addItem,
        updateQuantity,
        updatePackaging,
        updateProductNotes,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </QuotationCartContext.Provider>
  );
};

export function useQuotationCart() {
  const ctx = useContext(QuotationCartContext);
  if (!ctx) throw new Error('useQuotationCart must be used within QuotationCartProvider');
  return ctx;
}
