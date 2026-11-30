import { describe, expect, it, vi } from 'vitest';
import type { FetchFn } from '../../src/api/kiosk-api';
import { createKioskSettingsApi } from '../../src/api/kiosk-settings-api';
import { log } from '../../src/lib/log';

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function makeApi(fetchImpl: FetchFn) {
  return createKioskSettingsApi({ baseUrl: '/api/v1', fetchImpl, logger: log.child({ component: 'test' }) });
}

function answer(settings: Record<string, unknown>, idleVideo?: unknown): unknown {
  return { success: true, data: { settings, ...(idleVideo === undefined ? {} : { idleVideo }) } };
}

const GOOD_SETTINGS = { supportPhone: '+919876543210', idleStartSeconds: 45, quietIdleSeconds: 90, helpIdleSeconds: 120, idleMode: 'messages', idleMessages: ['Lockers open 24 hours'], appQrUrl: null, idleVideoFullScreen: false, idleShowQr: true };

const VIDEO = { url: 'https://res.cloudinary.com/demo/video/upload/v1/mlock/kiosk/idle.mp4', sha256: 'a'.repeat(64), bytes: 12345678 };

describe('asking the server for the kiosk settings', () => {
  it('calls GET /kiosk/settings and never uses a saved copy', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer(GOOD_SETTINGS)));

    await makeApi(fetchImpl).getSettings();

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const call = fetchImpl.mock.calls[0];
    expect(call?.[0]).toBe('/api/v1/kiosk/settings');
    expect(call?.[1].method).toBe('GET');
    expect(call?.[1].cache).toBe('no-store');
  });

  it('passes on a good answer', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer(GOOD_SETTINGS)));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleVideo: null, restartNumber: null } });
  });

  it('keeps "no phone set" as null', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer({ ...GOOD_SETTINGS, supportPhone: null })));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, supportPhone: null, idleVideo: null, restartNumber: null } });
  });

  it('uses the built-in times and no messages when the server does not send them', async () => {
    const older = { supportPhone: '+919876543210', idleStartSeconds: 45, idleMode: 'animation' };
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer(older)));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({
      kind: 'ok',
      settings: { ...older, quietIdleSeconds: 60, helpIdleSeconds: 60, idleMessages: [], idleVideo: null, restartNumber: null, appQrUrl: null, idleVideoFullScreen: false, idleShowQr: true },
    });
  });

  it('passes on the QR address the server sends', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer({ ...GOOD_SETTINGS, appQrUrl: 'https://mlock.in/get-app' })));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, appQrUrl: 'https://mlock.in/get-app', idleVideo: null, restartNumber: null } });
  });

  it('keeps the settings but uses no QR address when the server sends one it cannot trust', async () => {
    const untrusted: unknown[] = ['http://mlock.in/get-app', 'javascript:alert(1)', 'https://mlock.in/get app', 'mlock.in/get-app', 'https://', '', 123, 'https://' + 'a'.repeat(493)];
    for (const appQrUrl of untrusted) {
      const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer({ ...GOOD_SETTINGS, appQrUrl })));

      expect(await makeApi(fetchImpl).getSettings(), String(appQrUrl)).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, appQrUrl: null, idleVideo: null, restartNumber: null } });
    }
  });

  it('accepts a QR address of exactly 500 characters', async () => {
    const longest = 'https://' + 'a'.repeat(492);
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer({ ...GOOD_SETTINGS, appQrUrl: longest })));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, appQrUrl: longest, idleVideo: null, restartNumber: null } });
  });

  it('passes on the full-screen switch the server sends', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer({ ...GOOD_SETTINGS, idleVideoFullScreen: true })));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleVideoFullScreen: true, idleVideo: null, restartNumber: null } });
  });

  it('treats a full-screen switch it cannot trust as off, and keeps the other settings', async () => {
    const untrusted: unknown[] = ['true', 1, null, 'yes'];
    for (const idleVideoFullScreen of untrusted) {
      const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer({ ...GOOD_SETTINGS, idleVideoFullScreen })));

      expect(await makeApi(fetchImpl).getSettings(), String(idleVideoFullScreen)).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleVideoFullScreen: false, idleVideo: null, restartNumber: null } });
    }
  });

  it('passes on the show-QR switch the server sends', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer({ ...GOOD_SETTINGS, idleShowQr: false })));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleShowQr: false, idleVideo: null, restartNumber: null } });
  });

  it('treats a show-QR switch it cannot trust as on, so the QR code is never hidden by accident, and keeps the other settings', async () => {
    const untrusted: unknown[] = ['false', 0, null, 'no'];
    for (const idleShowQr of untrusted) {
      const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer({ ...GOOD_SETTINGS, idleShowQr })));

      expect(await makeApi(fetchImpl).getSettings(), String(idleShowQr)).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleShowQr: true, idleVideo: null, restartNumber: null } });
    }
  });

  it('passes on the video the server sends', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer(GOOD_SETTINGS, VIDEO)));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleVideo: VIDEO, restartNumber: null } });
  });

  it('ignores anything else the server says about the video', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer(GOOD_SETTINGS, { ...VIDEO, publicId: 'mlock/kiosk/abc', width: 1080 })));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleVideo: VIDEO, restartNumber: null } });
  });

  it('uses no video when the server says there is none', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer(GOOD_SETTINGS, null)));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleVideo: null, restartNumber: null } });
  });

  it('keeps the settings but drops a video it cannot trust', async () => {
    const untrusted: unknown[] = [
      { ...VIDEO, url: 'http://res.cloudinary.com/demo/video/upload/idle.mp4' },
      { ...VIDEO, url: '' },
      { ...VIDEO, sha256: 'abc' },
      { ...VIDEO, sha256: 'A'.repeat(64) },
      { ...VIDEO, bytes: 0 },
      { ...VIDEO, bytes: 1.5 },
      { ...VIDEO, bytes: '12345678' },
      { url: VIDEO.url },
      'idle.mp4',
      42,
    ];

    for (const idleVideo of untrusted) {
      const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, answer(GOOD_SETTINGS, idleVideo)));

      expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleVideo: null, restartNumber: null } });
    }
  });

  it('passes on the restart number the server sends, including 0', async () => {
    for (const restartNumber of [0, 7]) {
      const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, { success: true, data: { settings: GOOD_SETTINGS, restartNumber } }));

      expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleVideo: null, restartNumber } });
    }
  });

  it('keeps the settings but drops a restart number it cannot trust', async () => {
    const untrusted: unknown[] = [-1, 1.5, '7', 'x', {}, true];

    for (const restartNumber of untrusted) {
      const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, { success: true, data: { settings: GOOD_SETTINGS, restartNumber } }));

      expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleVideo: null, restartNumber: null } });
    }
  });

  it('uses no restart number when the server says there is none', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, { success: true, data: { settings: GOOD_SETTINGS, restartNumber: null } }));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'ok', settings: { ...GOOD_SETTINGS, idleVideo: null, restartNumber: null } });
  });

  it('says unavailable when the server refuses or has a problem', async () => {
    for (const status of [401, 500, 503]) {
      const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(status, { success: false, error: { code: 'ANY' } }));

      expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'unavailable' });
    }
  });

  it('says unavailable when the server cannot be reached', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockRejectedValue(new TypeError('network down'));

    expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'unavailable' });
  });

  it('does not trust an answer that is not what was promised', async () => {
    const bad: unknown[] = [
      answer({ ...GOOD_SETTINGS, idleStartSeconds: 5 }),
      answer({ ...GOOD_SETTINGS, idleStartSeconds: 9999 }),
      answer({ ...GOOD_SETTINGS, idleStartSeconds: 12.5 }),
      answer({ ...GOOD_SETTINGS, idleStartSeconds: '45' }),
      answer({ ...GOOD_SETTINGS, quietIdleSeconds: 5 }),
      answer({ ...GOOD_SETTINGS, helpIdleSeconds: 9999 }),
      answer({ ...GOOD_SETTINGS, helpIdleSeconds: '60' }),
      answer({ ...GOOD_SETTINGS, idleMessages: 'hello' }),
      answer({ ...GOOD_SETTINGS, idleMessages: ['a', 'b', 'c', 'd', 'e', 'f'] }),
      answer({ ...GOOD_SETTINGS, idleMessages: ['x'.repeat(81)] }),
      answer({ ...GOOD_SETTINGS, idleMessages: [''] }),
      answer({ supportPhone: null, idleStartSeconds: 45 }),
      { success: true, data: {} },
      { success: false, error: { code: 'ANY' } },
      'not json at all',
    ];

    for (const body of bad) {
      const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, body));

      expect(await makeApi(fetchImpl).getSettings()).toEqual({ kind: 'unavailable' });
    }
  });
});

/** The restart number header of each request that was made, in order. Null means the header was not sent. */
function sentHeaders(calls: Array<Parameters<FetchFn>>): Array<string | null> {
  return calls.map((call) => new Headers(call[1].headers).get('x-kiosk-restart-number'));
}

function withNumber(restartNumber: unknown): unknown {
  return { success: true, data: { settings: GOOD_SETTINGS, restartNumber } };
}

/** A fetch that answers each request with the next body, once each (a response body can only be read once). */
function fetchReturning(...bodies: unknown[]) {
  const fetchImpl = vi.fn<FetchFn>();
  for (const body of bodies) {
    fetchImpl.mockResolvedValueOnce(reply(200, body));
  }
  return fetchImpl;
}

describe('telling the server which restart number this page started with', () => {
  it('sends nothing on the first request, because a fresh page has nothing to report yet', async () => {
    const fetchImpl = fetchReturning(withNumber(3));

    await makeApi(fetchImpl).getSettings();

    expect(sentHeaders(fetchImpl.mock.calls)).toEqual([null]);
  });

  it('sends the number the page started with on every later request', async () => {
    const fetchImpl = fetchReturning(withNumber(3), withNumber(3), withNumber(3));
    const api = makeApi(fetchImpl);

    await api.getSettings();
    await api.getSettings();
    await api.getSettings();

    expect(sentHeaders(fetchImpl.mock.calls)).toEqual([null, '3', '3']);
  });

  it('keeps sending the starting number after the server raises it, never the newest one', async () => {
    const fetchImpl = fetchReturning(withNumber(3), withNumber(4), withNumber(5), withNumber(5));
    const api = makeApi(fetchImpl);

    await api.getSettings();
    await api.getSettings();
    await api.getSettings();
    await api.getSettings();

    expect(sentHeaders(fetchImpl.mock.calls)).toEqual([null, '3', '3', '3']);
  });

  it('sends zero as a real starting number', async () => {
    const fetchImpl = fetchReturning(withNumber(0), withNumber(0));
    const api = makeApi(fetchImpl);

    await api.getSettings();
    await api.getSettings();

    expect(sentHeaders(fetchImpl.mock.calls)).toEqual([null, '0']);
  });

  it('takes no starting point from an answer without a number, and takes the first answer that has one', async () => {
    const fetchImpl = fetchReturning(answer(GOOD_SETTINGS), withNumber(null), withNumber(6), withNumber(7));
    const api = makeApi(fetchImpl);

    await api.getSettings();
    await api.getSettings();
    await api.getSettings();
    await api.getSettings();

    expect(sentHeaders(fetchImpl.mock.calls)).toEqual([null, null, null, '6']);
  });

  it('takes no starting point from a number it cannot trust', async () => {
    const fetchImpl = fetchReturning(withNumber(-1), withNumber(5), withNumber(5));
    const api = makeApi(fetchImpl);

    await api.getSettings();
    await api.getSettings();
    await api.getSettings();

    expect(sentHeaders(fetchImpl.mock.calls)).toEqual([null, null, '5']);
  });

  it('takes no starting point from a failed request', async () => {
    const fetchImpl = vi
      .fn<FetchFn>()
      .mockRejectedValueOnce(new TypeError('network down'))
      .mockResolvedValueOnce(reply(503, { success: false, error: { code: 'ANY' } }))
      .mockResolvedValueOnce(reply(200, withNumber(4)))
      .mockResolvedValueOnce(reply(200, withNumber(4)));
    const api = makeApi(fetchImpl);

    await api.getSettings();
    await api.getSettings();
    await api.getSettings();
    await api.getSettings();

    expect(sentHeaders(fetchImpl.mock.calls)).toEqual([null, null, null, '4']);
  });

  it('starts clean for a new connection, which is what a page reload creates', async () => {
    const before = fetchReturning(withNumber(3), withNumber(3));
    const beforeApi = makeApi(before);
    await beforeApi.getSettings();
    await beforeApi.getSettings();
    expect(sentHeaders(before.mock.calls)).toEqual([null, '3']);

    const after = fetchReturning(withNumber(5));
    await makeApi(after).getSettings();

    expect(sentHeaders(after.mock.calls)).toEqual([null]);
  });
});

describe('telling the server which kiosk version this is', () => {
  function makeVersionedApi(fetchImpl: FetchFn, appVersion?: string | null) {
    return createKioskSettingsApi({ baseUrl: '/api/v1', fetchImpl, logger: log.child({ component: 'test' }), ...(appVersion === undefined ? {} : { appVersion }) });
  }

  function versionHeaders(calls: Array<Parameters<FetchFn>>): Array<string | null> {
    return calls.map((call) => new Headers(call[1].headers).get('x-kiosk-version'));
  }

  it('sends the version on the first request and on every later one', async () => {
    const fetchImpl = fetchReturning(withNumber(3), withNumber(3), withNumber(3));
    const api = makeVersionedApi(fetchImpl, '0.1.0');

    await api.getSettings();
    await api.getSettings();
    await api.getSettings();

    expect(versionHeaders(fetchImpl.mock.calls)).toEqual(['0.1.0', '0.1.0', '0.1.0']);
  });

  it('sends it together with the restart number, and neither takes the place of the other', async () => {
    const fetchImpl = fetchReturning(withNumber(3), withNumber(3));
    const api = makeVersionedApi(fetchImpl, '0.1.0');

    await api.getSettings();
    await api.getSettings();

    expect(versionHeaders(fetchImpl.mock.calls)).toEqual(['0.1.0', '0.1.0']);
    expect(sentHeaders(fetchImpl.mock.calls)).toEqual([null, '3']);
  });

  it('sends no version header when it has none to send', async () => {
    const nothing = fetchReturning(withNumber(3));
    await makeVersionedApi(nothing).getSettings();
    const empty = fetchReturning(withNumber(3));
    await makeVersionedApi(empty, null).getSettings();

    expect(versionHeaders(nothing.mock.calls)).toEqual([null]);
    expect(versionHeaders(empty.mock.calls)).toEqual([null]);
  });
});
