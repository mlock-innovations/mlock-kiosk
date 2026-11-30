import { describe, expect, it } from 'vitest';
import { readKioskVersion } from '../src/version';

// The version this kiosk build reports to the server. The server only accepts 1 to 20 letters, digits and . + - , so
// anything else is not sent at all, and never stops the kiosk from working.

describe('readKioskVersion', () => {
  it.each(['0.1.0', '1.2.3-beta.1', '2.0.0+build5', '10'])('accepts the plain version %s', (version) => {
    expect(readKioskVersion(version)).toBe(version);
  });

  it('removes spaces around the version', () => {
    expect(readKioskVersion('  0.1.0  ')).toBe('0.1.0');
  });

  it('accepts exactly 20 characters and refuses 21', () => {
    expect(readKioskVersion('1'.repeat(20))).toBe('1'.repeat(20));
    expect(readKioskVersion('1'.repeat(21))).toBeNull();
  });

  it.each([undefined, null, '', '   ', 'has space', '1.0.0/evil', 'v1_0', 'ver\u00e9', 123, {}, []])('gives nothing for %j', (value) => {
    expect(readKioskVersion(value)).toBeNull();
  });
});
