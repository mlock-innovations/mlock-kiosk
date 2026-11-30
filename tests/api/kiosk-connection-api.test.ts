import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FetchFn } from '../../src/api/kiosk-api';
import { createKioskConnectionApi } from '../../src/api/kiosk-connection-api';
import { log } from '../../src/lib/log';

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function makeApi(fetchImpl: FetchFn, timeoutMs?: number) {
  return createKioskConnectionApi({
    baseUrl: '/api/v1',
    fetchImpl,
    logger: log.child({ component: 'test' }),
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('checking that the kiosk can reach the server', () => {
  it('calls GET /kiosk/me and never uses a saved copy', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, { success: true }));

    await makeApi(fetchImpl).check();

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const call = fetchImpl.mock.calls[0];
    expect(call?.[0]).toBe('/api/v1/kiosk/me');
    expect(call?.[1].method).toBe('GET');
    expect(call?.[1].cache).toBe('no-store');
  });

  it('says online for a good answer', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, { success: true, data: {} }));

    expect(await makeApi(fetchImpl).check()).toEqual({ kind: 'online' });
  });

  it.each([401, 403])('says unauthorized when the server answers %i', async (status) => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(status, { success: false }));

    expect(await makeApi(fetchImpl).check()).toEqual({ kind: 'unauthorized' });
  });

  it.each([500, 502, 503, 504, 404, 429])('says offline when the answer is %i', async (status) => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(status, { success: false }));

    expect(await makeApi(fetchImpl).check()).toEqual({ kind: 'offline' });
  });

  it('says offline when a 200 answer is a web page and not the server', async () => {
    const page = new Response('<!doctype html><html></html>', { status: 200, headers: { 'Content-Type': 'text/html' } });
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(page);

    expect(await makeApi(fetchImpl).check()).toEqual({ kind: 'offline' });
  });

  it('says offline when a 200 answer has no body', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(new Response('', { status: 200 }));

    expect(await makeApi(fetchImpl).check()).toEqual({ kind: 'offline' });
  });

  it('says offline when a 200 answer is JSON but not an object', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, null));

    expect(await makeApi(fetchImpl).check()).toEqual({ kind: 'offline' });
  });

  it('says offline when the request fails', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockRejectedValue(new TypeError('Failed to fetch'));

    expect(await makeApi(fetchImpl).check()).toEqual({ kind: 'offline' });
  });

  it('never throws, even if fetch itself throws at once', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockImplementation(() => {
      throw new Error('boom');
    });

    expect(await makeApi(fetchImpl).check()).toEqual({ kind: 'offline' });
  });

  it('gives up after the timeout and says offline', async () => {
    vi.useFakeTimers();
    const fetchImpl = vi.fn<FetchFn>().mockImplementation(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            reject(new DOMException('aborted', 'AbortError'));
          });
        }),
    );

    const pending = makeApi(fetchImpl, 4000).check();
    await vi.advanceTimersByTimeAsync(4000);

    expect(await pending).toEqual({ kind: 'offline' });
  });
});
