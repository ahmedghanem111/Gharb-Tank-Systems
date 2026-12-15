import type { CurrencyCode, Locale } from '../types/domain';

export function formatCurrency(amount: number, currency: CurrencyCode, locale: Locale): string {
  const intlLocale = locale === 'ar' ? 'ar-SA' : 'en-US';
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatNumber(value: number, locale: Locale): string {
  const intlLocale = locale === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.NumberFormat(intlLocale).format(value);
}

export function formatDate(isoDate: string, locale: Locale): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const intlLocale = locale === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.DateTimeFormat(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(date);
}

export function formatDateTime(isoDate: string, locale: Locale): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  const intlLocale = locale === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.DateTimeFormat(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
