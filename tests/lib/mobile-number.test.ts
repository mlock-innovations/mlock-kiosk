import { describe, expect, it } from 'vitest';
import {
  formatMobile,
  hasImpossibleStart,
  isValidIndianMobile,
  toIndianE164,
} from '../../src/lib/mobile-number';

describe('isValidIndianMobile', () => {
  it('accepts 10 digits starting with 6, 7, 8 or 9', () => {
    for (const first of ['6', '7', '8', '9']) {
      expect(isValidIndianMobile(`${first}876543210`)).toBe(true);
    }
  });

  it('rejects wrong starts, wrong lengths and non-digits', () => {
    expect(isValidIndianMobile('5876543210')).toBe(false);
    expect(isValidIndianMobile('987654321')).toBe(false);
    expect(isValidIndianMobile('98765432100')).toBe(false);
    expect(isValidIndianMobile('98765abcde')).toBe(false);
    expect(isValidIndianMobile('')).toBe(false);
  });
});

describe('hasImpossibleStart', () => {
  it('flags a first digit that no Indian mobile number starts with', () => {
    expect(hasImpossibleStart('5')).toBe(true);
    expect(hasImpossibleStart('0123')).toBe(true);
  });

  it('does not flag an empty entry or a possible start', () => {
    expect(hasImpossibleStart('')).toBe(false);
    expect(hasImpossibleStart('9')).toBe(false);
  });
});

describe('formatMobile', () => {
  it('groups the number as 5 + 5 digits once it is longer than 5', () => {
    expect(formatMobile('')).toBe('');
    expect(formatMobile('98765')).toBe('98765');
    expect(formatMobile('987654')).toBe('98765 4');
    expect(formatMobile('9876543210')).toBe('98765 43210');
  });
});

describe('toIndianE164', () => {
  it('adds the +91 country code', () => {
    expect(toIndianE164('9876543210')).toBe('+919876543210');
  });
});
