import type { ConnectionState } from './use-kiosk-connection';

interface ResolveInput {
  /** What the real connection check says. */
  real: ConnectionState;
  /** True only while developing on a computer, never in a built kiosk. */
  isDev: boolean;
  /** The part of the address after the "?", for example "?connection=offline". */
  search: string;
}

const FORCEABLE: readonly ConnectionState[] = ['online', 'offline', 'unauthorized'];

function isForceable(value: string | null): value is 'online' | 'offline' | 'unauthorized' {
  return FORCEABLE.some((state) => state === value);
}

/**
 * Which connection verdict the screen should use.
 * A real kiosk always uses the real one. While developing there is no real station to talk to, so the screen says
 * "online" unless the address asks for a particular verdict, which lets each screen be looked at in the browser.
 */
export function resolveConnectionState({ real, isDev, search }: ResolveInput): ConnectionState {
  if (!isDev) return real;

  const forced = new URLSearchParams(search).get('connection');
  return isForceable(forced) ? forced : 'online';
}
