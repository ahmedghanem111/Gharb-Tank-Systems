import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../api/client';
import { Brand, Category, WebsiteSettings } from '../types';

export function useWebsiteSettings() {
  return useQuery({
    queryKey: ['public-settings'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: WebsiteSettings }>('/public/settings');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function usePublicCategories() {
  return useQuery({
    queryKey: ['public-categories'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: Category[] }>('/public/categories');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function usePublicBrands() {
  return useQuery({
    queryKey: ['public-brands'],
    queryFn: async () => {
      const res = await apiRequest<{ success: boolean; data: Brand[] }>('/public/brands');
      return res.data;
    },
    staleTime: 5 * 60 * 1000,
  });
}
