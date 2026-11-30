import { createHash } from 'node:crypto';
import { Blob as NodeBlob } from 'node:buffer';
import { describe, expect, it, vi } from 'vitest';
import type { KioskIdleVideoRef } from '../../src/api/kiosk-settings-api';
import { log } from '../../src/lib/log';
import {
  createLocalVideoStore,
  type DirectoryLike,
  type FileHandleLike,
  type VideoStoreDeps,
  type WritableFileLike,
} from '../../src/video/local-video-store';

// The local copy of the idle video. The browser's private storage is replaced by an in-memory stand-in, and the fingerprint
// is the real SHA-256, so what these tests check is the logic: when to download, what to trust, and what to clean up.

interface Faults {
  createWritable: boolean;
}

class FakeDirectory implements DirectoryLike {
  readonly files = new Map<string, Uint8Array>();
  readonly directories = new Map<string, FakeDirectory>();

  private readonly faults: Faults;

  constructor(faults: Faults) {
    this.faults = faults;
  }

  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<DirectoryLike> {
    let found = this.directories.get(name);
    if (!found) {
      if (!options?.create) return Promise.reject(Object.assign(new Error('not found'), { name: 'NotFoundError' }));
      found = new FakeDirectory(this.faults);
      this.directories.set(name, found);
    }
    return Promise.resolve(found);
  }

  getFileHandle(name: string, options?: { create?: boolean }): Promise<FileHandleLike> {
    if (!this.files.has(name)) {
      if (!options?.create) return Promise.reject(Object.assign(new Error('not found'), { name: 'NotFoundError' }));
      this.files.set(name, new Uint8Array(0));
    }
    const files = this.files;
    const faults = this.faults;
    return Promise.resolve({
      getFile: () => Promise.resolve(new NodeBlob([files.get(name) ?? new Uint8Array(0)]) as unknown as Blob),
      createWritable: (): Promise<WritableFileLike> => {
        if (faults.createWritable) return Promise.reject(new Error('the disk is full'));
        const chunks: Uint8Array[] = [];
        return Promise.resolve({
          write: (chunk: Uint8Array) => {
            chunks.push(chunk);
            return Promise.resolve();
          },
          close: () => {
            files.set(name, Buffer.concat(chunks));
            return Promise.resolve();
          },
          abort: () => Promise.resolve(),
        });
      },
    });
  }

  removeEntry(name: string): Promise<void> {
    if (!this.files.delete(name) && !this.directories.delete(name)) {
      return Promise.reject(Object.assign(new Error('not found'), { name: 'NotFoundError' }));
    }
    return Promise.resolve();
  }

  async *keys(): AsyncGenerator<string> {
    for (const name of [...this.files.keys(), ...this.directories.keys()]) yield name;
  }
}

function makeBytes(length: number, seed = 1): Uint8Array {
  return Uint8Array.from({ length }, (_unused, index) => (index * 31 + seed * 17) % 251);
}

function fingerprint(bytes: Uint8Array): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function refFor(bytes: Uint8Array, name = 'idle'): KioskIdleVideoRef {
  return { url: `https://res.cloudinary.com/demo/video/upload/v1/mlock/kiosk/${name}.mp4`, sha256: fingerprint(bytes), bytes: bytes.length };
}

/** An answer that arrives in two pieces, like a real download. */
function download(bytes: Uint8Array): Response {
  const half = Math.floor(bytes.length / 2);
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes.slice(0, half));
      controller.enqueue(bytes.slice(half));
      controller.close();
    },
  });
  return new Response(stream, { status: 200 });
}

type FetchFn = VideoStoreDeps['fetchImpl'];

function setup(options: { fetchImpl?: FetchFn; getRoot?: () => Promise<DirectoryLike> } = {}) {
  const faults: Faults = { createWritable: false };
  const root = new FakeDirectory(faults);
  const fetchImpl = options.fetchImpl ?? vi.fn<FetchFn>();
  const deps: VideoStoreDeps = {
    getRoot: options.getRoot ?? (() => Promise.resolve(root)),
    fetchImpl,
    sha256Hex: (data) => Promise.resolve(createHash('sha256').update(Buffer.from(data)).digest('hex')),
    logger: log.child({ component: 'test' }),
  };
  return { root, faults, fetchImpl: fetchImpl as ReturnType<typeof vi.fn<FetchFn>>, deps, store: createLocalVideoStore(deps) };
}

function folderOf(root: FakeDirectory): FakeDirectory {
  const folder = root.directories.get('idle-video');
  if (!folder) throw new Error('the idle-video folder was not created');
  return folder;
}

function names(root: FakeDirectory): string[] {
  return [...folderOf(root).files.keys()].sort();
}

function seed(root: FakeDirectory, files: Record<string, Uint8Array>): void {
  const folder = new FakeDirectory({ createWritable: false });
  for (const [name, bytes] of Object.entries(files)) folder.files.set(name, bytes);
  root.directories.set('idle-video', folder);
}

describe('the local copy of the idle video', () => {
  it('downloads, checks and keeps the video, then hands back the file', async () => {
    const bytes = makeBytes(1000);
    const video = refFor(bytes);
    const { root, fetchImpl, store } = setup();
    fetchImpl.mockImplementation(() => Promise.resolve(download(bytes)));

    const outcome = await store.prepare(video);

    expect(outcome.kind).toBe('ready');
    if (outcome.kind === 'ready') expect(Buffer.from(await outcome.file.arrayBuffer())).toEqual(Buffer.from(bytes));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe(video.url);
    expect(names(root)).toEqual([`${video.sha256}.mp4`, `${video.sha256}.ok`].sort());
  });

  it('asks for the video without sending any login or cookies', async () => {
    const bytes = makeBytes(500);
    const { fetchImpl, store } = setup();
    fetchImpl.mockImplementation(() => Promise.resolve(download(bytes)));

    await store.prepare(refFor(bytes));

    expect(fetchImpl.mock.calls[0]?.[1].credentials).toBe('omit');
  });

  it('uses the copy it already has, even after a restart, and does not download again', async () => {
    const bytes = makeBytes(1000);
    const video = refFor(bytes);
    const first = setup();
    first.fetchImpl.mockImplementation(() => Promise.resolve(download(bytes)));
    await first.store.prepare(video);

    const restarted = createLocalVideoStore({ ...first.deps, fetchImpl: first.fetchImpl });
    const outcome = await restarted.prepare(video);

    expect(outcome.kind).toBe('ready');
    expect(first.fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('downloads again when an earlier download was cut off and left no marker', async () => {
    const bytes = makeBytes(1000);
    const video = refFor(bytes);
    const { root, fetchImpl, store } = setup();
    seed(root, { [`${video.sha256}.mp4`]: bytes.slice(0, 400) });
    fetchImpl.mockImplementation(() => Promise.resolve(download(bytes)));

    const outcome = await store.prepare(video);

    expect(outcome.kind).toBe('ready');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(Buffer.from(folderOf(root).files.get(`${video.sha256}.mp4`) ?? new Uint8Array(0))).toEqual(Buffer.from(bytes));
  });

  it('downloads again when the stored copy is not the size it should be', async () => {
    const bytes = makeBytes(1000);
    const video = refFor(bytes);
    const { root, fetchImpl, store } = setup();
    seed(root, { [`${video.sha256}.mp4`]: bytes.slice(0, 400), [`${video.sha256}.ok`]: new Uint8Array(0) });
    fetchImpl.mockImplementation(() => Promise.resolve(download(bytes)));

    const outcome = await store.prepare(video);

    expect(outcome.kind).toBe('ready');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(Buffer.from(folderOf(root).files.get(`${video.sha256}.mp4`) ?? new Uint8Array(0))).toEqual(Buffer.from(bytes));
  });

  it('refuses a download with the wrong fingerprint and keeps nothing of it', async () => {
    const bytes = makeBytes(1000);
    const video = refFor(bytes);
    const { root, fetchImpl, store } = setup();
    fetchImpl.mockImplementation(() => Promise.resolve(download(makeBytes(1000, 2))));

    const outcome = await store.prepare(video);

    expect(outcome).toEqual({ kind: 'unavailable', reason: 'wrong_fingerprint' });
    expect(names(root)).toEqual([]);
  });

  it('refuses a download that is not the size the server promised and keeps nothing of it', async () => {
    const bytes = makeBytes(1000);
    const video = refFor(bytes);
    const { root, fetchImpl, store } = setup();
    fetchImpl.mockImplementation(() => Promise.resolve(download(bytes.slice(0, 700))));

    const outcome = await store.prepare(video);

    expect(outcome).toEqual({ kind: 'unavailable', reason: 'wrong_size' });
    expect(names(root)).toEqual([]);
  });

  it('says unavailable when the server answers with an error or cannot be reached', async () => {
    const video = refFor(makeBytes(1000));
    const refused = setup();
    refused.fetchImpl.mockResolvedValue(new Response('nope', { status: 404 }));
    const unreachable = setup();
    unreachable.fetchImpl.mockRejectedValue(new TypeError('network down'));

    expect(await refused.store.prepare(video)).toEqual({ kind: 'unavailable', reason: 'download_failed' });
    expect(await unreachable.store.prepare(video)).toEqual({ kind: 'unavailable', reason: 'download_failed' });
    expect(names(refused.root)).toEqual([]);
  });

  it('says unavailable, and never throws, when the storage fails', async () => {
    const bytes = makeBytes(1000);
    const video = refFor(bytes);
    const full = setup();
    full.faults.createWritable = true;
    full.fetchImpl.mockImplementation(() => Promise.resolve(download(bytes)));
    const missing = setup({ getRoot: () => Promise.reject(new Error('no storage here')) });

    expect(await full.store.prepare(video)).toEqual({ kind: 'unavailable', reason: 'storage_error' });
    expect(await missing.store.prepare(video)).toEqual({ kind: 'unavailable', reason: 'storage_error' });
  });

  it('removes older videos and leftover partial files once the new one is ready', async () => {
    const bytes = makeBytes(1000);
    const video = refFor(bytes);
    const { root, fetchImpl, store } = setup();
    seed(root, { 'old.mp4': makeBytes(50), 'old.ok': new Uint8Array(0), 'cut-off.part': makeBytes(10) });
    fetchImpl.mockImplementation(() => Promise.resolve(download(bytes)));

    await store.prepare(video);

    expect(names(root)).toEqual([`${video.sha256}.mp4`, `${video.sha256}.ok`].sort());
  });

  it('keeps the older video when the new one cannot be downloaded', async () => {
    const { root, fetchImpl, store } = setup();
    seed(root, { 'old.mp4': makeBytes(50), 'old.ok': new Uint8Array(0) });
    fetchImpl.mockResolvedValue(new Response('down', { status: 503 }));

    await store.prepare(refFor(makeBytes(1000)));

    expect(names(root)).toEqual(['old.mp4', 'old.ok']);
  });

  it('downloads the same video only once when it is asked for twice at the same time', async () => {
    const bytes = makeBytes(1000);
    const video = refFor(bytes);
    const { fetchImpl, store } = setup();
    fetchImpl.mockImplementation(() => Promise.resolve(download(bytes)));

    const [one, two] = await Promise.all([store.prepare(video), store.prepare(video)]);

    expect(one.kind).toBe('ready');
    expect(two.kind).toBe('ready');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('handles two different videos one after the other, and ends with only the latest', async () => {
    const first = makeBytes(1000, 1);
    const second = makeBytes(1200, 2);
    const firstVideo = refFor(first, 'first');
    const secondVideo = refFor(second, 'second');
    const { root, fetchImpl, store } = setup();
    fetchImpl.mockImplementation((url) => Promise.resolve(download(url.includes('first') ? first : second)));

    const [one, two] = await Promise.all([store.prepare(firstVideo), store.prepare(secondVideo)]);

    expect(one.kind).toBe('ready');
    expect(two.kind).toBe('ready');
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(names(root)).toEqual([`${secondVideo.sha256}.mp4`, `${secondVideo.sha256}.ok`].sort());
  });

  it('clears everything it keeps, and clearing nothing is fine', async () => {
    const { root, store } = setup();
    seed(root, { 'old.mp4': makeBytes(50), 'old.ok': new Uint8Array(0) });

    await store.clear();
    await store.clear();

    expect(names(root)).toEqual([]);
  });

  it('never throws when clearing fails', async () => {
    const { store } = setup({ getRoot: () => Promise.reject(new Error('no storage here')) });

    await expect(store.clear()).resolves.toBeUndefined();
  });
});
