import { webcrypto } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { FetchFn } from '../../src/api/kiosk-api';
import { log } from '../../src/lib/log';
import type { DirectoryLike } from '../../src/video/local-video-store';
import { createVideoStoreIfSupported, sha256HexOf } from '../../src/video/video-store-support';

// Whether this browser can keep a local copy of the video at all. On an address that is not secure (plain http on a
// network address) the browser hides its private storage and its fingerprint function, and the kiosk stays on the animation.

const subtle = webcrypto.subtle;
const fetchImpl = vi.fn<FetchFn>();

/** A storage root with nothing in it. */
const emptyRoot: DirectoryLike = {
  getDirectoryHandle: () => Promise.reject(Object.assign(new Error('not found'), { name: 'NotFoundError' })),
  getFileHandle: () => Promise.reject(Object.assign(new Error('not found'), { name: 'NotFoundError' })),
  removeEntry: () => Promise.resolve(),
  // eslint-disable-next-line require-yield
  async *keys() {
    return;
  },
};

describe('whether this browser can keep a local copy of the video', () => {
  it('has no store when the browser has no private storage', () => {
    const logger = log.child({ component: 'test' });
    const warn = vi.spyOn(logger, 'warn');

    expect(createVideoStoreIfSupported({ storage: undefined, subtle, fetchImpl, logger })).toBeNull();
    expect(createVideoStoreIfSupported({ storage: {}, subtle, fetchImpl, logger })).toBeNull();
    expect(warn).toHaveBeenCalledWith('video.store.unsupported', expect.any(String), { storage: false, subtle: true });
  });

  it('has no store when the browser has no fingerprint function', () => {
    const logger = log.child({ component: 'test' });
    const warn = vi.spyOn(logger, 'warn');

    const store = createVideoStoreIfSupported({ storage: { getDirectory: () => Promise.resolve(emptyRoot) }, subtle: undefined, fetchImpl, logger });

    expect(store).toBeNull();
    expect(warn).toHaveBeenCalledWith('video.store.unsupported', expect.any(String), { storage: true, subtle: false });
  });

  it('says what is missing when both are', () => {
    const logger = log.child({ component: 'test' });
    const warn = vi.spyOn(logger, 'warn');

    createVideoStoreIfSupported({ storage: undefined, subtle: undefined, fetchImpl, logger });

    expect(warn).toHaveBeenCalledWith('video.store.unsupported', expect.any(String), { storage: false, subtle: false });
  });

  it('gives a working store when the browser has both', async () => {
    const logger = log.child({ component: 'test' });
    const getDirectory = vi.fn<() => Promise<DirectoryLike>>().mockResolvedValue(emptyRoot);

    const store = createVideoStoreIfSupported({ storage: { getDirectory }, subtle, fetchImpl, logger });

    expect(store).not.toBeNull();
    await store?.clear();
    expect(getDirectory).toHaveBeenCalledTimes(1);
  });
});

describe('the fingerprint of some data', () => {
  it('is the SHA-256 in lowercase hexadecimal', async () => {
    const empty = new ArrayBuffer(0);
    const abc = new TextEncoder().encode('abc');

    expect(await sha256HexOf(subtle, empty)).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(await sha256HexOf(subtle, abc.buffer.slice(abc.byteOffset, abc.byteOffset + abc.byteLength))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('is always 64 characters, even when the first bytes are zero', async () => {
    const data = new Uint8Array([0]).buffer;

    expect(await sha256HexOf(subtle, data)).toMatch(/^[0-9a-f]{64}$/);
  });
});
