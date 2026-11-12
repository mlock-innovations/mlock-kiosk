import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GetKioskSettingsOutcome, KioskSettingsApi } from '../../src/api/kiosk-settings-api';
import { useKioskSettings } from '../../src/settings/use-kiosk-settings';

// The new settings at their built-in values, so the older tests can add them to what they expect.
const EXTRA = { quietIdleSeconds: 60, helpIdleSeconds: 60, idleMessages: [] as readonly string[], idleVideo: null as { url: string; sha256: string; bytes: number } | null, restartNumber: null as number | null, appQrUrl: null as string | null, idleVideoFullScreen: false as boolean, idleShowQr: true as boolean };
const VIDEO = { url: 'https://res.cloudinary.com/demo/video/upload/v1/mlock/kiosk/idle.mp4', sha256: 'a'.repeat(64), bytes: 12345678 };
const FALLBACK = { supportPhone: '1800 000 000', idleStartSeconds: 30, idleMode: 'animation', ...EXTRA };
const REFRESH_MS = 60_000;

function answer(supportPhone: string | null, idleStartSeconds: number): GetKioskSettingsOutcome {
  return { kind: 'ok', settings: { supportPhone, idleStartSeconds, idleMode: 'animation', ...EXTRA } };
}

const UNAVAILABLE: GetKioskSettingsOutcome = { kind: 'unavailable' };

function makeApi(...answers: GetKioskSettingsOutcome[]) {
  const getSettings = vi.fn<KioskSettingsApi['getSettings']>();
  for (const next of answers) {
    getSettings.mockResolvedValueOnce(next);
  }
  return { api: { getSettings } satisfies KioskSettingsApi, getSettings };
}

/** Lets pending promises finish and moves the fake clock forward. */
async function pass(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('the kiosk settings from the server', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the built-in values until the server has answered', () => {
    const getSettings = vi.fn<KioskSettingsApi['getSettings']>(() => new Promise<GetKioskSettingsOutcome>(() => undefined));
    const { result } = renderHook(() => useKioskSettings({ getSettings }, FALLBACK, REFRESH_MS));

    expect(result.current).toEqual(FALLBACK);
  });

  it('uses the values from the server once they arrive', async () => {
    const { api } = makeApi(answer('1800 111 111', 90));
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);

    expect(result.current).toEqual({ supportPhone: '1800 111 111', idleStartSeconds: 90, idleMode: 'animation', ...EXTRA });
  });

  it('keeps the built-in number when the server has none, but still uses its idle time', async () => {
    const { api } = makeApi(answer(null, 45));
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);

    expect(result.current.supportPhone).toBe('1800 000 000');
    expect(result.current.idleStartSeconds).toBe(45);
  });

  it('stays on the built-in values when the server cannot be reached', async () => {
    const { api } = makeApi(UNAVAILABLE);
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);

    expect(result.current).toEqual(FALLBACK);
  });

  it('asks again after the refresh time and shows what changed', async () => {
    const { api, getSettings } = makeApi(answer('1800 111 111', 90), answer('1800 222 222', 120));
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);
    expect(result.current.supportPhone).toBe('1800 111 111');
    expect(getSettings).toHaveBeenCalledTimes(1);

    await pass(REFRESH_MS);

    expect(getSettings).toHaveBeenCalledTimes(2);
    expect(result.current).toEqual({ supportPhone: '1800 222 222', idleStartSeconds: 120, idleMode: 'animation', ...EXTRA });
  });

  it('keeps the last good values when a later refresh fails', async () => {
    const { api, getSettings } = makeApi(answer('1800 111 111', 90), UNAVAILABLE);
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);
    await pass(REFRESH_MS);

    expect(getSettings).toHaveBeenCalledTimes(2);
    expect(result.current).toEqual({ supportPhone: '1800 111 111', idleStartSeconds: 90, idleMode: 'animation', ...EXTRA });
  });

  it('uses the idle times, style and messages from the server', async () => {
    const settings = {
      supportPhone: null,
      idleStartSeconds: 45,
      quietIdleSeconds: 90,
      helpIdleSeconds: 120,
      idleMode: 'messages',
      idleMessages: ['Lockers open 24 hours'],
      idleVideo: null,
      restartNumber: null,
      appQrUrl: null,
      idleVideoFullScreen: false,
      idleShowQr: true,
    };
    const { api } = makeApi({ kind: 'ok', settings });
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);

    expect(result.current).toEqual({ ...settings, supportPhone: FALLBACK.supportPhone });
  });

  it('uses the video from the server', async () => {
    const { api } = makeApi({ kind: 'ok', settings: { supportPhone: null, idleStartSeconds: 45, idleMode: 'video', ...EXTRA, idleVideo: VIDEO } });
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);

    expect(result.current.idleVideo).toEqual(VIDEO);
    expect(result.current.idleMode).toBe('video');
  });

  it('goes back to no video when the server stops sending one', async () => {
    const withVideo: GetKioskSettingsOutcome = { kind: 'ok', settings: { supportPhone: null, idleStartSeconds: 45, idleMode: 'video', ...EXTRA, idleVideo: VIDEO } };
    const { api } = makeApi(withVideo, answer(null, 45));
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);
    expect(result.current.idleVideo).toEqual(VIDEO);
    await pass(REFRESH_MS);

    expect(result.current.idleVideo).toBeNull();
  });

  it('uses the restart number from the server', async () => {
    const { api } = makeApi({ kind: 'ok', settings: { supportPhone: null, idleStartSeconds: 45, idleMode: 'animation', ...EXTRA, restartNumber: 3 } });
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);

    expect(result.current.restartNumber).toBe(3);
  });

  it('uses the QR address from the server', async () => {
    const { api } = makeApi({ kind: 'ok', settings: { supportPhone: null, idleStartSeconds: 45, idleMode: 'animation', ...EXTRA, appQrUrl: 'https://mlock.in/get-app' } });
    const { result } = renderHook(() => useKioskSettings(api, { ...FALLBACK, appQrUrl: 'https://built-in.example/get-app' }, REFRESH_MS));

    await pass(0);

    expect(result.current.appQrUrl).toBe('https://mlock.in/get-app');
  });

  it('keeps the built-in QR address when the server has none', async () => {
    const { api } = makeApi(answer(null, 45));
    const { result } = renderHook(() => useKioskSettings(api, { ...FALLBACK, appQrUrl: 'https://built-in.example/get-app' }, REFRESH_MS));

    await pass(0);

    expect(result.current.appQrUrl).toBe('https://built-in.example/get-app');
    expect(result.current.idleStartSeconds).toBe(45);
  });

  it('goes back to the built-in QR address when the server stops sending one', async () => {
    const withAddress: GetKioskSettingsOutcome = { kind: 'ok', settings: { supportPhone: null, idleStartSeconds: 45, idleMode: 'animation', ...EXTRA, appQrUrl: 'https://mlock.in/get-app' } };
    const { api } = makeApi(withAddress, answer(null, 45));
    const { result } = renderHook(() => useKioskSettings(api, { ...FALLBACK, appQrUrl: 'https://built-in.example/get-app' }, REFRESH_MS));

    await pass(0);
    expect(result.current.appQrUrl).toBe('https://mlock.in/get-app');
    await pass(REFRESH_MS);

    expect(result.current.appQrUrl).toBe('https://built-in.example/get-app');
  });

  it('uses the full-screen switch from the server', async () => {
    const { api } = makeApi({ kind: 'ok', settings: { supportPhone: null, idleStartSeconds: 45, idleMode: 'video', ...EXTRA, idleVideoFullScreen: true } });
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);

    expect(result.current.idleVideoFullScreen).toBe(true);
  });

  it('uses the show-QR switch from the server', async () => {
    const { api } = makeApi({ kind: 'ok', settings: { supportPhone: null, idleStartSeconds: 45, idleMode: 'animation', ...EXTRA, idleShowQr: false } });
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);

    expect(result.current.idleShowQr).toBe(false);
  });

  it('asks again every minute when no other time is given', async () => {
    const { api, getSettings } = makeApi(answer('1800 111 111', 90), answer('1800 222 222', 120));
    const { result } = renderHook(() => useKioskSettings(api, FALLBACK));

    await pass(0);
    expect(getSettings).toHaveBeenCalledTimes(1);

    await pass(59_999);
    expect(getSettings).toHaveBeenCalledTimes(1);

    await pass(1);
    expect(getSettings).toHaveBeenCalledTimes(2);
    expect(result.current.supportPhone).toBe('1800 222 222');
  });

  it('stops asking once the screen is gone', async () => {
    const { api, getSettings } = makeApi(answer('1800 111 111', 90));
    const { unmount } = renderHook(() => useKioskSettings(api, FALLBACK, REFRESH_MS));

    await pass(0);
    unmount();
    await pass(REFRESH_MS * 3);

    expect(getSettings).toHaveBeenCalledTimes(1);
  });
});
