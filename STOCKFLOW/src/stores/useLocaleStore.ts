import { create } from 'zustand';
import { getTranslations } from '../i18n/translations';
import type { Locale } from '../types/domain';

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
}

const syncHtmlDirection = (locale: Locale) => {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }
};

export const useLocaleStore = create<LocaleState>((set, get) => ({
  locale: 'en',
  setLocale: (locale) => {
    syncHtmlDirection(locale);
    set({ locale });
  },
  toggleLocale: () => {
    const next: Locale = get().locale === 'en' ? 'ar' : 'en';
    syncHtmlDirection(next);
    set({ locale: next });
  },
}));

export function useT() {
  const locale = useLocaleStore((s) => s.locale);
  return {
    locale,
    isRtl: locale === 'ar',
    t: getTranslations(locale),
  };
}
