import type { FetchFn } from '../api/kiosk-api';
import type { KioskIdleVideoRef } from '../api/kiosk-settings-api';
import type { Logger } from '../lib/logger/logger';

/**
 * The kiosk keeps its own copy of the idle video in the browser's private storage, so the screen plays from the kiosk
 * itself and never streams from the server. Each video is a file named after its fingerprint (<sha256>.mp4). A second,
 * empty file (<sha256>.ok) is written only after the download was checked, so a download that was cut off is never
 * mistaken for a good copy.
 *
 * These small interfaces describe the part of the browser's storage that is used, so the logic can be tested with an
 * in-memory stand-in. The real browser objects fit them.
 */
export interface WritableFileLike {
  /** The browser only accepts bytes held in an ordinary ArrayBuffer, which is what a download always gives. */
  write(chunk: Uint8Array<ArrayBuffer>): Promise<void>;
  close(): Promise<void>;
  abort(): Promise<void>;
}

export interface FileHandleLike {
  getFile(): Promise<Blob>;
  createWritable(): Promise<WritableFileLike>;
}

export interface DirectoryLike {
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirectoryLike>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandleLike>;
  removeEntry(name: string): Promise<void>;
  keys(): AsyncIterable<string>;
}

export interface VideoStoreDeps {
  /** The root of the browser's private storage. */
  readonly getRoot: () => Promise<DirectoryLike>;
  readonly fetchImpl: FetchFn;
  /** The SHA-256 of the data, in lowercase hexadecimal. */
  readonly sha256Hex: (data: ArrayBuffer) => Promise<string>;
  readonly logger: Logger;
}

export type UnavailableReason = 'download_failed' | 'wrong_size' | 'wrong_fingerprint' | 'storage_error';

export type PrepareOutcome = { readonly kind: 'ready'; readonly file: Blob } | { readonly kind: 'unavailable'; readonly reason: UnavailableReason };

export interface LocalVideoStore {
  /** Makes sure the kiosk holds a checked copy of this video. Never throws: the screen shows the animation when it is `unavailable`. */
  readonly prepare: (video: KioskIdleVideoRef) => Promise<PrepareOutcome>;
  /** Removes every video the kiosk keeps. Never throws. */
  readonly clear: () => Promise<void>;
}

const FOLDER = 'idle-video';

function isNotFound(error: unknown): boolean {
  return error instanceof Error && error.name === 'NotFoundError';
}

async function removeQuietly(directory: DirectoryLike, name: string): Promise<void> {
  try {
    await directory.removeEntry(name);
  } catch {
    // Already gone, or it cannot be removed right now; either way there is nothing more to do here.
  }
}

async function namesIn(directory: DirectoryLike): Promise<Set<string>> {
  const names = new Set<string>();
  for await (const name of directory.keys()) names.add(name);
  return names;
}

export function createLocalVideoStore(deps: VideoStoreDeps): LocalVideoStore {
  const { getRoot, fetchImpl, sha256Hex, logger } = deps;

  // One job at a time, so a newer video can never clean up files that an older download is still writing.
  let queue: Promise<unknown> = Promise.resolve();
  const inFlight = new Map<string, Promise<PrepareOutcome>>();

  async function removeAllExcept(directory: DirectoryLike, keep: ReadonlySet<string>): Promise<void> {
    for (const name of await namesIn(directory)) {
      if (!keep.has(name)) await removeQuietly(directory, name);
    }
  }

  async function prepareNow(video: KioskIdleVideoRef): Promise<PrepareOutcome> {
    const dataName = `${video.sha256}.mp4`;
    const markerName = `${video.sha256}.ok`;
    let directory: DirectoryLike | null = null;
    try {
      const root = await getRoot();
      directory = await root.getDirectoryHandle(FOLDER, { create: true });
      const keep = new Set([dataName, markerName]);

      const present = await namesIn(directory);
      if (present.has(dataName) && present.has(markerName)) {
        const existing = await (await directory.getFileHandle(dataName)).getFile();
        if (existing.size === video.bytes) {
          await removeAllExcept(directory, keep);
          return { kind: 'ready', file: existing };
        }
      }
      for (const name of keep) {
        if (present.has(name)) await removeQuietly(directory, name);
      }

      let response: Response;
      try {
        response = await fetchImpl(video.url, { method: 'GET', mode: 'cors', credentials: 'omit', cache: 'no-store' });
      } catch {
        logger.warn('video.download.unreachable', 'Could not reach the server to download the idle video', {});
        return { kind: 'unavailable', reason: 'download_failed' };
      }
      if (!response.ok || response.body === null) {
        logger.warn('video.download.refused', 'The server did not give the idle video', { status: response.status });
        return { kind: 'unavailable', reason: 'download_failed' };
      }

      const handle = await directory.getFileHandle(dataName, { create: true });
      const writable = await handle.createWritable();
      const reader = response.body.getReader();
      let written = 0;
      let failure: UnavailableReason | null = null;
      for (;;) {
        let chunk: ReadableStreamReadResult<Uint8Array>;
        try {
          chunk = await reader.read();
        } catch {
          failure = 'download_failed';
          break;
        }
        if (chunk.done) break;
        written += chunk.value.byteLength;
        // More than the server promised: stop at once, so a wrong file can never fill the disk.
        if (written > video.bytes) {
          failure = 'wrong_size';
          break;
        }
        try {
          // The bytes of a download are always held in an ordinary ArrayBuffer, which the type of the stream does not say.
          await writable.write(chunk.value as Uint8Array<ArrayBuffer>);
        } catch {
          failure = 'storage_error';
          break;
        }
      }
      if (failure !== null) {
        await reader.cancel().catch(() => undefined);
        await writable.abort().catch(() => undefined);
        await removeQuietly(directory, dataName);
        logger.warn('video.download.failed', 'The idle video download did not finish', { reason: failure });
        return { kind: 'unavailable', reason: failure };
      }
      await writable.close();

      if (written !== video.bytes) {
        await removeQuietly(directory, dataName);
        logger.warn('video.download.wrong_size', 'The idle video is not the size the server promised', { promised: video.bytes, received: written });
        return { kind: 'unavailable', reason: 'wrong_size' };
      }

      const file = await (await directory.getFileHandle(dataName)).getFile();
      const fingerprint = await sha256Hex(await file.arrayBuffer());
      if (fingerprint !== video.sha256) {
        await removeQuietly(directory, dataName);
        logger.warn('video.download.wrong_fingerprint', 'The idle video does not match its fingerprint', {});
        return { kind: 'unavailable', reason: 'wrong_fingerprint' };
      }

      const marker = await (await directory.getFileHandle(markerName, { create: true })).createWritable();
      await marker.close();
      await removeAllExcept(directory, keep);
      return { kind: 'ready', file };
    } catch (error) {
      if (directory !== null) {
        await removeQuietly(directory, dataName);
        await removeQuietly(directory, markerName);
      }
      logger.warn('video.store.failed', 'The idle video could not be kept', { reason: error instanceof Error ? error.name : 'unknown' });
      return { kind: 'unavailable', reason: 'storage_error' };
    }
  }

  async function clearNow(): Promise<void> {
    try {
      const root = await getRoot();
      const directory = await root.getDirectoryHandle(FOLDER);
      await removeAllExcept(directory, new Set());
    } catch (error) {
      if (!isNotFound(error)) {
        logger.warn('video.store.clear_failed', 'The kept idle videos could not be removed', { reason: error instanceof Error ? error.name : 'unknown' });
      }
    }
  }

  function prepare(video: KioskIdleVideoRef): Promise<PrepareOutcome> {
    const running = inFlight.get(video.sha256);
    if (running) return running;
    const job = queue.then(() => prepareNow(video));
    queue = job;
    inFlight.set(video.sha256, job);
    void job.finally(() => {
      inFlight.delete(video.sha256);
    });
    return job;
  }

  function clear(): Promise<void> {
    const job = queue.then(() => clearNow());
    queue = job;
    return job;
  }

  return { prepare, clear };
}
