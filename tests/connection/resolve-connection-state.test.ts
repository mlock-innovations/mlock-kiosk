import { describe, expect, it } from 'vitest';
import { resolveConnectionState } from '../../src/connection/resolve-connection-state';
import type { ConnectionState } from '../../src/connection/use-kiosk-connection';

// Which connection verdict the screen uses: the real one on a real kiosk, a forced one when developing.

const ALL_STATES: ConnectionState[] = ['checking', 'online', 'offline', 'unauthorized'];

describe('choosing the connection verdict to show', () => {
  describe('on a real kiosk', () => {
    it.each(ALL_STATES)('uses the real verdict %s', (real) => {
      expect(resolveConnectionState({ real, isDev: false, search: '' })).toBe(real);
    });

    it('ignores a forced verdict in the address', () => {
      expect(resolveConnectionState({ real: 'online', isDev: false, search: '?connection=offline' })).toBe('online');
      expect(resolveConnectionState({ real: 'offline', isDev: false, search: '?connection=online' })).toBe('offline');
    });
  });

  describe('while developing', () => {
    it.each(ALL_STATES)('ignores the real verdict %s and says online by default', (real) => {
      expect(resolveConnectionState({ real, isDev: true, search: '' })).toBe('online');
    });

    it.each<ConnectionState>(['online', 'offline', 'unauthorized'])('shows %s when the address asks for it', (forced) => {
      expect(resolveConnectionState({ real: 'online', isDev: true, search: `?connection=${forced}` })).toBe(forced);
    });

    it('finds the request among other parts of the address', () => {
      expect(resolveConnectionState({ real: 'online', isDev: true, search: '?a=1&connection=offline&b=2' })).toBe('offline');
    });

    it('says online when the address asks for something unknown', () => {
      expect(resolveConnectionState({ real: 'offline', isDev: true, search: '?connection=banana' })).toBe('online');
    });
  });
});
