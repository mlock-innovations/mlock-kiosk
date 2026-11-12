import { describe, expect, it } from 'vitest';
import { REDACTED, maskPhone, redact } from '@/lib/logger/redact';

describe('redact', () => {
  it('hides PINs, codes, tokens and passwords by key name', () => {
    expect(redact({ pin: '123456', otp: '9999', authToken: 'abc', password: 'x', stationId: 's1' })).toEqual({
      pin: REDACTED,
      otp: REDACTED,
      authToken: REDACTED,
      password: REDACTED,
      stationId: 's1',
    });
  });
  it('reaches inside nested objects and lists', () => {
    expect(redact({ a: { b: [{ pin: '1' }] } })).toEqual({ a: { b: [{ pin: REDACTED }] } });
  });
  it('masks phone numbers and keeps the last two digits', () => {
    expect(redact({ phone: '+919826080407' })).toEqual({ phone: '•'.repeat(10) + '07' });
    expect(maskPhone('12')).toBe(REDACTED);
  });
  it('turns errors into name and message only', () => {
    expect(redact(new Error('boom'))).toEqual({ name: 'Error', message: 'boom' });
  });
  it('survives circular references', () => {
    const a: Record<string, unknown> = { name: 'a' };
    a['self'] = a;
    expect(redact(a)).toEqual({ name: 'a', self: '[circular]' });
  });
  it('stops at a safe depth', () => {
    const deep = { l1: { l2: { l3: { l4: { l5: { l6: { l7: { l8: 'x' } } } } } } } };
    expect(JSON.stringify(redact(deep))).toContain('[truncated]');
  });
  it('writes bigint and function values as text', () => {
    expect(redact({ big: 10n, fn: () => 1 })).toEqual({ big: '10', fn: '[function]' });
  });
});
