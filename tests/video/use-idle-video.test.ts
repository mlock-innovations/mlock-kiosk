import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KioskIdleVideoRef } from '../../src/api/kiosk-settings-api';
import type { LocalVideoStore, PrepareOutcome } from '../../src/video/local-video-store';
import { useIdleVideo } from '../../src/video/use-idle-video';

// Turns the video the server announced into an address the screen can play: the kiosk's own checked copy, or nothing.

const ONE: KioskIdleVideoRef = { url: 'https://res.cloudinary.com/demo/video/upload/v1/one.mp4', sha256: 'a'.repeat(64), bytes: 1000 };
const TWO: KioskIdleVideoRef = { url: 'https://res.cloudinary.com/demo/video/upload/v1/two.mp4', sha256: 'b'.repeat(64), bytes: 2000 };
const RETRY_MS = 60_000;

const ready = (file: Blob): PrepareOutcome => ({ kind: 'ready', file });
const UNAVAILABLE: PrepareOutcome = { kind: 'unavailable', reason: 'download_failed' };

function makeStore() {
  const prepare = vi.fn<LocalVideoStore['prepare']>();
  const clear = vi.fn<LocalVideoStore['clear']>().mockResolvedValue(undefined);
  return { store: { prepare, clear } satisfies LocalVideoStore, prepare, clear };
}

function makeUrls() {
  const made: Blob[] = [];
  const createObjectUrl = vi.fn((blob: Blob) => {
    made.push(blob);
    return `blob:copy-${String(made.length)}`;
  });
  const revokeObjectUrl = vi.fn<(url: string) => void>();
  return { createObjectUrl, revokeObjectUrl, options: { createObjectUrl, revokeObjectUrl, retryMs: RETRY_MS } };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** Lets pending promises finish. */
async function flush(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

describe('the playable address of the idle video', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('has none, and asks for nothing, when this browser cannot keep a copy', async () => {
    const { options, createObjectUrl } = makeUrls();
    const { result } = renderHook(() => useIdleVideo(null, ONE, options));

    await flush();

    expect(result.current).toBeNull();
    expect(createObjectUrl).not.toHaveBeenCalled();
  });

  it('has none, and asks for nothing, when there is no video', async () => {
    const { store, prepare } = makeStore();
    const { options } = makeUrls();
    const { result } = renderHook(() => useIdleVideo(store, null, options));

    await flush();

    expect(result.current).toBeNull();
    expect(prepare).not.toHaveBeenCalled();
  });

  it('gives an address for the kiosk own copy once it is ready', async () => {
    const file = new Blob(['one']);
    const { store, prepare } = makeStore();
    prepare.mockResolvedValue(ready(file));
    const { options, createObjectUrl } = makeUrls();
    const { result } = renderHook(() => useIdleVideo(store, ONE, options));

    await flush();

    expect(prepare).toHaveBeenCalledWith(ONE);
    expect(createObjectUrl).toHaveBeenCalledWith(file);
    expect(result.current).toBe('blob:copy-1');
  });

  it('has none while the copy is still being made', async () => {
    const { store, prepare } = makeStore();
    prepare.mockReturnValue(new Promise<PrepareOutcome>(() => undefined));
    const { options } = makeUrls();
    const { result } = renderHook(() => useIdleVideo(store, ONE, options));

    await flush();

    expect(result.current).toBeNull();
  });

  it('has none when the copy cannot be made, and tries again later', async () => {
    const { store, prepare } = makeStore();
    prepare.mockResolvedValueOnce(UNAVAILABLE).mockResolvedValueOnce(ready(new Blob(['one'])));
    const { options } = makeUrls();
    const { result } = renderHook(() => useIdleVideo(store, ONE, options));

    await flush();
    expect(result.current).toBeNull();
    expect(prepare).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(RETRY_MS);
    });

    expect(prepare).toHaveBeenCalledTimes(2);
    expect(result.current).toBe('blob:copy-1');
  });

  it('does not start over when the settings refresh with the same video', async () => {
    const { store, prepare } = makeStore();
    prepare.mockResolvedValue(ready(new Blob(['one'])));
    const { options, revokeObjectUrl } = makeUrls();
    const { result, rerender } = renderHook(({ video }) => useIdleVideo(store, video, options), { initialProps: { video: ONE as KioskIdleVideoRef | null } });
    await flush();

    rerender({ video: { ...ONE } });
    await flush();

    expect(prepare).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrl).not.toHaveBeenCalled();
    expect(result.current).toBe('blob:copy-1');
  });

  it('switches to a new video and lets go of the old address', async () => {
    const { store, prepare } = makeStore();
    prepare.mockResolvedValueOnce(ready(new Blob(['one']))).mockResolvedValueOnce(ready(new Blob(['two'])));
    const { options, revokeObjectUrl } = makeUrls();
    const { result, rerender } = renderHook(({ video }) => useIdleVideo(store, video, options), { initialProps: { video: ONE as KioskIdleVideoRef | null } });
    await flush();
    expect(result.current).toBe('blob:copy-1');

    rerender({ video: TWO });

    // The old video keeps playing, and its address stays valid, until the new copy is ready.
    expect(result.current).toBe('blob:copy-1');
    expect(revokeObjectUrl).not.toHaveBeenCalled();
    await flush();
    expect(prepare).toHaveBeenLastCalledWith(TWO);
    expect(result.current).toBe('blob:copy-2');
    expect(revokeObjectUrl).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:copy-1');
  });

  it('keeps playing the old video while the new one is still being made', async () => {
    const second = deferred<PrepareOutcome>();
    const { store, prepare } = makeStore();
    prepare.mockResolvedValueOnce(ready(new Blob(['one']))).mockReturnValueOnce(second.promise);
    const { options, revokeObjectUrl } = makeUrls();
    const { result, rerender } = renderHook(({ video }) => useIdleVideo(store, video, options), { initialProps: { video: ONE as KioskIdleVideoRef | null } });
    await flush();
    expect(result.current).toBe('blob:copy-1');

    rerender({ video: TWO });
    await flush();

    expect(result.current).toBe('blob:copy-1');
    expect(revokeObjectUrl).not.toHaveBeenCalled();

    second.resolve(ready(new Blob(['two'])));
    await flush();

    expect(result.current).toBe('blob:copy-2');
    expect(revokeObjectUrl).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:copy-1');
  });

  it('keeps playing the old video when the new one cannot be made, and switches once a later try works', async () => {
    const { store, prepare } = makeStore();
    prepare.mockResolvedValueOnce(ready(new Blob(['one']))).mockResolvedValueOnce(UNAVAILABLE).mockResolvedValueOnce(ready(new Blob(['two'])));
    const { options, revokeObjectUrl } = makeUrls();
    const { result, rerender } = renderHook(({ video }) => useIdleVideo(store, video, options), { initialProps: { video: ONE as KioskIdleVideoRef | null } });
    await flush();
    expect(result.current).toBe('blob:copy-1');

    rerender({ video: TWO });
    await flush();

    expect(prepare).toHaveBeenCalledTimes(2);
    expect(result.current).toBe('blob:copy-1');
    expect(revokeObjectUrl).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(RETRY_MS);
    });

    expect(prepare).toHaveBeenCalledTimes(3);
    expect(result.current).toBe('blob:copy-2');
    expect(revokeObjectUrl).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:copy-1');
  });

  it('ignores a late answer for a video that is no longer wanted', async () => {
    const late = deferred<PrepareOutcome>();
    const { store, prepare } = makeStore();
    prepare.mockReturnValueOnce(late.promise).mockResolvedValueOnce(ready(new Blob(['two'])));
    const { options, createObjectUrl } = makeUrls();
    const { result, rerender } = renderHook(({ video }) => useIdleVideo(store, video, options), { initialProps: { video: ONE as KioskIdleVideoRef | null } });

    rerender({ video: TWO });
    await flush();
    expect(result.current).toBe('blob:copy-1');

    late.resolve(ready(new Blob(['one'])));
    await flush();

    expect(createObjectUrl).toHaveBeenCalledTimes(1);
    expect(result.current).toBe('blob:copy-1');
  });

  it('lets go of the address when the screen is gone', async () => {
    const { store, prepare } = makeStore();
    prepare.mockResolvedValue(ready(new Blob(['one'])));
    const { options, revokeObjectUrl } = makeUrls();
    const { unmount } = renderHook(() => useIdleVideo(store, ONE, options));
    await flush();

    unmount();

    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:copy-1');
  });

  it('has none again, and lets go of the address, when the video is taken away', async () => {
    const { store, prepare } = makeStore();
    prepare.mockResolvedValue(ready(new Blob(['one'])));
    const { options, revokeObjectUrl } = makeUrls();
    const { result, rerender } = renderHook(({ video }) => useIdleVideo(store, video, options), { initialProps: { video: ONE as KioskIdleVideoRef | null } });
    await flush();

    rerender({ video: null });
    await flush();

    expect(result.current).toBeNull();
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:copy-1');
  });
});
