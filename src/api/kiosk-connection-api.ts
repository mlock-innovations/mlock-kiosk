import type { FetchFn, KioskApiOptions } from './kiosk-api';

/**
 * What one check found:
 *  - online: the server answered and knows this station.
 *  - unauthorized: the server answered but refused this station's key (401 or 403).
 *  - offline: no usable answer (no network, the server is down, a timeout, or something that is not our server).
 */
export type ConnectionOutcome = { readonly kind: 'online' } | { readonly kind: 'unauthorized' } | { readonly kind: 'offline' };

export interface KioskConnectionApiOptions {
  readonly baseUrl: string;
  readonly fetchImpl: FetchFn;
  readonly logger: KioskApiOptions['logger'];
  readonly timeoutMs?: number;
}

export interface KioskConnectionApi {
  /** Never throws. Always resolves to one of the three outcomes. */
  readonly check: () => Promise<ConnectionOutcome>;
}

const DEFAULT_TIMEOUT_MS = 4000;

const ONLINE: ConnectionOutcome = { kind: 'online' };
const UNAUTHORIZED: ConnectionOutcome = { kind: 'unauthorized' };
const OFFLINE: ConnectionOutcome = { kind: 'offline' };

/** True only for a JSON object, so a web page or an empty body is never mistaken for our server. */
async function hasJsonObjectBody(response: Response): Promise<boolean> {
  try {
    const body: unknown = await response.json();
    return typeof body === 'object' && body !== null && !Array.isArray(body);
  } catch {
    return false;
  }
}

export function createKioskConnectionApi(options: KioskConnectionApiOptions): KioskConnectionApi {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function check(): Promise<ConnectionOutcome> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    try {
      const response = await options.fetchImpl(`${options.baseUrl}/kiosk/me`, {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });

      if (response.status === 401 || response.status === 403) return UNAUTHORIZED;
      if (!response.ok) return OFFLINE;
      return (await hasJsonObjectBody(response)) ? ONLINE : OFFLINE;
    } catch {
      return OFFLINE;
    } finally {
      clearTimeout(timer);
    }
  }

  return { check };
}
