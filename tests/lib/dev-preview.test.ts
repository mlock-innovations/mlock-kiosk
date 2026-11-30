import { describe, expect, it } from 'vitest';
import { initialPath } from '../../src/lib/dev-preview';

describe('initialPath', () => {
  it('opens a preview address while developing', () => {
    expect(initialPath(true, '/dev/bill/paid')).toBe('/dev/bill/paid');
  });

  it('opens Home for any other address while developing', () => {
    expect(initialPath(true, '/')).toBe('/');
    expect(initialPath(true, '/pin')).toBe('/');
  });

  it('always opens Home on a real kiosk, even for a preview address', () => {
    expect(initialPath(false, '/dev/bill/paid')).toBe('/');
  });
});
