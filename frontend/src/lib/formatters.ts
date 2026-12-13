import type { DecimalString } from '../types/api';

/**
 * Display configuration.
 * Note: The backend stores numeric amounts without a currency field or conversion.
 * Centralize locale and currency here so display conventions can be changed in one place.
 */
export const DISPLAY_LOCALE = 'en-IN';
export const DISPLAY_CURRENCY = 'INR';

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  upi: 'UPI',
  card: 'Card',
  cash: 'Cash',
  bank_transfer: 'Bank Transfer',
};

export function toAmountNumber(value: DecimalString | null | undefined): number {
  if (value === null || value === undefined || value === '') {
    return 0;
  }
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function toOptionalAmountNumber(
  value: DecimalString | null | undefined,
): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatCurrency(
  value: DecimalString | null | undefined,
  options?: {
    locale?: string;
    currency?: string;
    maximumFractionDigits?: number;
  },
): string {
  const numeric = toAmountNumber(value);
  const locale = options?.locale ?? DISPLAY_LOCALE;
  const currency = options?.currency ?? DISPLAY_CURRENCY;

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: numeric % 1 === 0 ? 0 : 2,
    maximumFractionDigits: options?.maximumFractionDigits ?? 2,
  }).format(numeric);
}

export function formatDate(isoDate: string, locale: string = DISPLAY_LOCALE): string {
  if (!isoDate) return '—';
  // Append T00:00:00 for bare YYYY-MM-DD dates so local timezone doesn't shift the day.
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
    ? `${isoDate}T00:00:00`
    : isoDate;
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatDateTime(
  isoDateTime: string,
  locale: string = DISPLAY_LOCALE,
): string {
  if (!isoDateTime) return '—';
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) {
    return isoDateTime;
  }
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function formatMonthYear(
  year: number,
  month: number,
  locale: string = DISPLAY_LOCALE,
): string {
  const date = new Date(year, month - 1, 1);
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function getMonthOptions(locale: string = DISPLAY_LOCALE): Array<{
  value: number;
  label: string;
}> {
  return Array.from({ length: 12 }, (_, index) => {
    const monthNumber = index + 1;
    const label = new Intl.DateTimeFormat(locale, { month: 'long' }).format(
      new Date(2026, index, 1),
    );
    return { value: monthNumber, label };
  });
}

export function getCurrentMonthYear(): { year: number; month: number } {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  };
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatPaymentMethod(method: string): string {
  return PAYMENT_METHOD_LABELS[method] ?? method.replace(/_/g, ' ');
}

export function formatCategoryLabel(category: string): string {
  const trimmed = category.trim();
  if (!trimmed) return 'Uncategorized';
  return trimmed
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

export function formatOrdinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return `${day}th`;
  }
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function formatPercent(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return `${value.toFixed(1).replace(/\.0$/, '')}%`;
}
