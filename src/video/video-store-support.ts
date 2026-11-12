import type { FetchFn } from '../api/kiosk-api';
import type { Logger } from '../lib/logger/logger';
import { createLocalVideoStore, type DirectoryLike, type LocalVideoStore } from './local-video-store';

/** The part of the browser's crypto object that is used. */
export interface Subtle {
  digest(algorithm: string, data: ArrayBuffer): Promise<ArrayBuffer>;
}

export interface VideoStoreSupportInputs {
  /** The browser's `navigator.storage`. It is missing, or has no private folder, on an address that is not secure. */
  readonly storage: { readonly getDirectory?: () => Promise<DirectoryLike> } | undefined;
  /** The browser's `crypto.subtle`. It is missing on an address that is not secure. */
  readonly subtle: Subtle | undefined;
  readonly fetchImpl: FetchFn;
  readonly logger: Logger;
}

/** The SHA-256 of the data in lowercase hexadecimal, the form the server sends. */
export async function sha256HexOf(subtle: Subtle, data: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await subtle.digest('SHA-256', data));
  return Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * The store that keeps the idle video on this kiosk, or null when this browser cannot do it. A null store is not a
 * failure: the kiosk simply keeps showing the animation.
 */
export function createVideoStoreIfSupported(inputs: VideoStoreSupportInputs): LocalVideoStore | null {
  const { storage, subtle, fetchImpl, logger } = inputs;
  // Bound, because the browser's function only works when it is called as part of its own storage object.
  const getDirectory = storage?.getDirectory?.bind(storage);
  if (getDirectory === undefined || subtle === undefined) {
    logger.warn('video.store.unsupported', 'This browser cannot keep a local copy of the idle video, so the kiosk shows the animation', {
      storage: getDirectory !== undefined,
      subtle: subtle !== undefined,
    });
    return null;
  }
  return createLocalVideoStore({
    getRoot: getDirectory,
    fetchImpl,
    sha256Hex: (data) => sha256HexOf(subtle, data),
    logger,
  });
}
