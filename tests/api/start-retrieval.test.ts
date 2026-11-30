// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createKioskApi, type FetchFn } from '../../src/api/kiosk-api';
import { createLogger, type LogEntry } from '../../src/lib/logger/logger';

const PHONE = '+919876543210';
const PIN = '482915';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function errorBody(code: string): unknown {
  return { success: false, error: { code, message: 'ignored' } };
}

function setup(fetchImpl: FetchFn) {
  const entries: LogEntry[] = [];
  const logger = createLogger({ sinks: [(entry) => entries.push(entry)], minLevel: 'debug' });
  return { entries, api: createKioskApi({ baseUrl: '/api/v1', fetchImpl, logger }) };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('startRetrieval', () => {
  it('returns the session when the server accepts the PIN', async () => {
    const { api } = setup(() =>
      Promise.resolve(
        jsonResponse(200, { success: true, data: { sessionToken: 'abc', expiresInSeconds: 180, pinIsTemporary: false } }),
      ),
    );
    expect(await api.startRetrieval({ phone: PHONE, pin: PIN })).toEqual({
      kind: 'started',
      sessionToken: 'abc',
      expiresInSeconds: 180,
      pinIsTemporary: false,
    });
  });

  it('sends the number and PIN as JSON to the start route', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(jsonResponse(422, errorBody('KIOSK_CREDENTIALS_INVALID')));
    await setup(fetchImpl).api.startRetrieval({ phone: PHONE, pin: PIN });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe('/api/v1/kiosk/retrieval/start');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({ phone: PHONE, pin: PIN });
  });

  it.each([
    [422, 'KIOSK_CREDENTIALS_INVALID', 'rejected'],
    [429, 'KIOSK_TEMPORARILY_LOCKED', 'locked'],
    [429, 'KIOSK_RATE_LIMITED', 'busy'],
    [404, 'KIOSK_NO_STORED_PHONE', 'no_booking'],
  ] as const)('maps %i %s to %s', async (status, code, kind) => {
    const { api } = setup(() => Promise.resolve(jsonResponse(status, errorBody(code))));
    expect(await api.startRetrieval({ phone: PHONE, pin: PIN })).toEqual({ kind });
  });

  it.each([
    [400, 'VALIDATION_ERROR'],
    [401, 'UNAUTHORIZED'],
    [500, 'INTERNAL_ERROR'],
  ] as const)('treats a %i answer (%s) as unavailable', async (status, code) => {
    const { api } = setup(() => Promise.resolve(jsonResponse(status, errorBody(code))));
    expect(await api.startRetrieval({ phone: PHONE, pin: PIN })).toEqual({ kind: 'unavailable' });
  });

  it('treats a network failure as unavailable', async () => {
    const { api } = setup(() => Promise.reject(new TypeError('Failed to fetch')));
    expect(await api.startRetrieval({ phone: PHONE, pin: PIN })).toEqual({ kind: 'unavailable' });
  });

  it('treats a success answer of the wrong shape as unavailable', async () => {
    const { api } = setup(() => Promise.resolve(jsonResponse(200, { success: true, data: { sessionToken: '' } })));
    expect(await api.startRetrieval({ phone: PHONE, pin: PIN })).toEqual({ kind: 'unavailable' });
  });

  it('treats an answer that is not JSON as unavailable', async () => {
    const { api } = setup(() => Promise.resolve(new Response('<html>Bad gateway</html>', { status: 502 })));
    expect(await api.startRetrieval({ phone: PHONE, pin: PIN })).toEqual({ kind: 'unavailable' });
  });

  it('gives up after 10 seconds', async () => {
    vi.useFakeTimers();
    const hanging: FetchFn = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    const { api } = setup(hanging);
    const pending = api.startRetrieval({ phone: PHONE, pin: PIN });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await pending).toEqual({ kind: 'unavailable' });
  });

  it('never writes the PIN or the number to the log', async () => {
    const failures: FetchFn[] = [
      () => Promise.reject(new TypeError('Failed to fetch')),
      () => Promise.resolve(jsonResponse(500, errorBody('INTERNAL_ERROR'))),
      () => Promise.resolve(jsonResponse(200, { success: true, data: {} })),
    ];
    for (const fetchImpl of failures) {
      const { api, entries } = setup(fetchImpl);
      await api.startRetrieval({ phone: PHONE, pin: PIN });
      const written = JSON.stringify(entries);
      expect(written).not.toContain(PIN);
      expect(written).not.toContain('9876543210');
    }
  });
});
