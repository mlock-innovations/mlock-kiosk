import { log } from '../lib/log';
import type { LocalVideoStore } from './local-video-store';
import { createVideoStoreIfSupported } from './video-store-support';

let cached: { readonly store: LocalVideoStore | null } | undefined;

/**
 * The store of this kiosk's real browser, or null when the browser cannot keep a local copy (for example on an address
 * that is not secure). Built on first use, so the warning for an unsupported browser is written once and only when needed.
 */
export function getDefaultVideoStore(): LocalVideoStore | null {
  cached ??= {
    store: createVideoStoreIfSupported({
      storage: typeof navigator === 'undefined' ? undefined : navigator.storage,
      subtle: typeof globalThis.crypto === 'undefined' ? undefined : globalThis.crypto.subtle,
      fetchImpl: (url, init) => fetch(url, init),
      logger: log.child({ component: 'idle-video' }),
    }),
  };
  return cached.store;
}
