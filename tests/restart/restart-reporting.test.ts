import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FetchFn } from '../../src/api/kiosk-api';
import { createKioskSettingsApi, type KioskSettingsApi } from '../../src/api/kiosk-settings-api';
import { log } from '../../src/lib/log';
import { useRestartPending } from '../../src/restart/use-restart-pending';
import { useKioskSettings, type KioskSettingsFallback } from '../../src/settings/use-kiosk-settings';

const REFRESH_MS = 60_000;

const FALLBACK: KioskSettingsFallback = {
  supportPhone: null,
  idleStartSeconds: 30,
  quietIdleSeconds: 60,
  helpIdleSeconds: 60,
  idleMode: 'animation',
  idleMessages: [],
  idleVideo: null,
  restartNumber: null,
  appQrUrl: null,
  idleVideoFullScreen: false,
  idleShowQr: true,
};

const SETTINGS = { supportPhone: null, idleStartSeconds: 30, quietIdleSeconds: 60, helpIdleSeconds: 60, idleMode: 'animation', idleMessages: [] };

function serverAnswer(restartNumber: number): Response {
  return new Response(JSON.stringify({ success: true, data: { settings: SETTINGS, restartNumber } }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** What the kiosk page does: the settings poll and the restart decision, together. */
function useSettingsAndRestart(api: KioskSettingsApi): boolean {
  const settings = useKioskSettings(api, FALLBACK, REFRESH_MS);
  return useRestartPending(settings.restartNumber);
}

/** Lets pending promises finish and moves the fake clock forward. */
async function pass(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('the number the kiosk reports and the restart it decides on', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('reports exactly the number the restart decision started from, so a pending restart never counts as a finished one', async () => {
    const fetchImpl = vi.fn<FetchFn>();
    for (const restartNumber of [3, 3, 4, 4, 5]) {
      fetchImpl.mockResolvedValueOnce(serverAnswer(restartNumber));
    }
    const api = createKioskSettingsApi({ baseUrl: '/api/v1', fetchImpl, logger: log.child({ component: 'test' }) });
    const { result } = renderHook(() => useSettingsAndRestart(api));

    const pendingAfterEachPoll: boolean[] = [];
    await pass(0);
    pendingAfterEachPoll.push(result.current);
    for (let poll = 1; poll < 5; poll += 1) {
      await pass(REFRESH_MS);
      pendingAfterEachPoll.push(result.current);
    }

    const sent = fetchImpl.mock.calls.map((call) => new Headers(call[1].headers).get('x-kiosk-restart-number'));
    expect(sent).toEqual([null, '3', '3', '3', '3']);
    expect(pendingAfterEachPoll).toEqual([false, false, true, true, true]);
  });
});
