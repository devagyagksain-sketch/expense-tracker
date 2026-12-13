import { describe, expect, it } from 'vitest';
import {
  formatCategoryLabel,
  formatCurrency,
  formatDate,
  formatOrdinalDay,
  formatPaymentMethod,
  toAmountNumber,
} from './formatters';

describe('formatters', () => {
  it('parses Pydantic Decimal strings and formats INR cleanly', () => {
    expect(toAmountNumber('12500.50')).toBe(12500.5);
    expect(formatCurrency('12500.50')).toContain('12,500.50');
    expect(formatCurrency('100000')).toContain('1,00,000');
  });

  it('formats payment methods, categories, dates, and ordinal days', () => {
    expect(formatPaymentMethod('bank_transfer')).toBe('Bank Transfer');
    expect(formatPaymentMethod('upi')).toBe('UPI');
    expect(formatCategoryLabel('food & dining')).toBe('Food & Dining');
    expect(formatDate('2026-12-05')).toContain('Dec');
    expect(formatOrdinalDay(1)).toBe('1st');
    expect(formatOrdinalDay(2)).toBe('2nd');
    expect(formatOrdinalDay(3)).toBe('3rd');
    expect(formatOrdinalDay(11)).toBe('11th');
    expect(formatOrdinalDay(22)).toBe('22nd');
  });
});
