import { useEffect, useState } from 'react';
import type { KioskIdleVideoRef } from '../api/kiosk-settings-api';
import type { LocalVideoStore, PrepareOutcome } from './local-video-store';

export interface IdleVideoOptions {
  /** Makes the temporary address a <video> can play from the kiosk's own file. */
  readonly createObjectUrl: (blob: Blob) => string;
  readonly revokeObjectUrl: (url: string) => void;
  /** How long to wait before trying again after the copy could not be made. */
  readonly retryMs: number;
}

const DEFAULT_RETRY_MS = 5 * 60 * 1000;

const DEFAULT_OPTIONS: IdleVideoOptions = {
  createObjectUrl: (blob) => URL.createObjectURL(blob),
  revokeObjectUrl: (url) => {
    URL.revokeObjectURL(url);
  },
  retryMs: DEFAULT_RETRY_MS,
};

/**
 * The address the idle screen can play the video from: the kiosk's own checked copy, never the server. It is null while
 * the first copy is being made, when it cannot be made, and when there is no video, and the screen then shows the animation.
 *
 * The video is compared by its fingerprint, not by the object the settings hand over, because the settings are read again
 * every few minutes and must never restart a video that is playing.
 *
 * When the video changes, the old one keeps playing until the new copy is ready (or for as long as new copies cannot be
 * made), so a replaced video never drops the screen back to the animation while the new file downloads. The old address
 * is released only after the screen has switched to the new one.
 */
export function useIdleVideo(store: LocalVideoStore | null, video: KioskIdleVideoRef | null, options: IdleVideoOptions = DEFAULT_OPTIONS): string | null {
  const [address, setAddress] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const sha256 = video?.sha256 ?? null;
  const url = video?.url ?? null;
  const bytes = video?.bytes ?? null;
  const { createObjectUrl, revokeObjectUrl, retryMs } = options;

  // With no video wanted, nothing is kept. React allows this kind of guarded update while rendering.
  if (sha256 === null && address !== null) {
    setAddress(null);
  }

  useEffect(() => {
    if (store === null || sha256 === null || url === null || bytes === null) return undefined;

    let active = true;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    function handle(outcome: PrepareOutcome): void {
      if (!active) return;
      if (outcome.kind === 'ready') {
        setAddress(createObjectUrl(outcome.file));
        return;
      }
      retryTimer = setTimeout(() => {
        setAttempt((current) => current + 1);
      }, retryMs);
    }

    void store.prepare({ url, sha256, bytes }).then(handle, () => {
      handle({ kind: 'unavailable', reason: 'storage_error' });
    });

    return () => {
      active = false;
      if (retryTimer !== undefined) clearTimeout(retryTimer);
    };
  }, [store, sha256, url, bytes, attempt, createObjectUrl, retryMs]);

  // Releases an address once the screen has moved on from it, and when the screen goes away.
  useEffect(() => {
    if (address === null) return undefined;
    return () => {
      revokeObjectUrl(address);
    };
  }, [address, revokeObjectUrl]);

  return address;
}
