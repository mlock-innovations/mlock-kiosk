import { describe, expect, it } from 'vitest';
import { formatPaise } from '@/lib/money';

describe('formatPaise', () => {
  it('shows whole rupees without decimals', () => {
    expect(formatPaise(8000)).toBe('₹80');
    expect(formatPaise(0)).toBe('₹0');
  });
  it('shows paise when there are any', () => {
    expect(formatPaise(8050)).toBe('₹80.50');
  });
  it('groups digits the Indian way', () => {
    expect(formatPaise(123456700)).toBe('₹12,34,567');
  });
  it('refuses anything that is not a whole number of paise', () => {
    expect(() => formatPaise(80.5)).toThrow(RangeError);
    expect(() => formatPaise(Number.NaN)).toThrow(RangeError);
  });
});
