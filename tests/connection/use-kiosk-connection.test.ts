import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionOutcome, KioskConnectionApi } from '../../src/api/kiosk-connection-api';
import { useKioskConnection } from '../../src/connection/use-kiosk-connection';

// How the kiosk decides whether it is connected, judged from a series of checks.

const ONLINE: ConnectionOutcome = { kind: 'online' };
const OFFLINE: ConnectionOutcome = { kind: 'offline' };
const UNAUTHORIZED: ConnectionOutcome = { kind: 'unauthorized' };

/** A fake connection that gives the answers in order, then repeats the last one. */
function fakeApi(...answers: ConnectionOutcome[]) {
  let index = 0;
  const check = vi.fn<KioskConnectionApi['check']>().mockImplementation(() => {
    const answer = answers[Math.min(index, answers.length - 1)] ?? OFFLINE;
    index += 1;
    return Promise.resolve(answer);
  });
  return { check };
}

async function pass(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function start(api: KioskConnectionApi) {
  const view = renderHook(() => useKioskConnection(api));
  await pass(0);
  return view;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('knowing whether the kiosk is connected', () => {
  it('checks at once and says "checking" until the first answer', () => {
    const api = fakeApi(ONLINE);

    const { result } = renderHook(() => useKioskConnection(api));

    expect(result.current).toBe('checking');
    expect(api.check).toHaveBeenCalledTimes(1);
  });

  it('says online after a good first answer', async () => {
    const { result } = await start(fakeApi(ONLINE));

    expect(result.current).toBe('online');
  });

  it('checks again 3 seconds after the last check finished', async () => {
    const api = fakeApi(ONLINE);
    await start(api);

    await pass(2999);
    expect(api.check).toHaveBeenCalledTimes(1);

    await pass(1);
    expect(api.check).toHaveBeenCalledTimes(2);
  });

  it('keeps checking every 3 seconds', async () => {
    const api = fakeApi(ONLINE);
    await start(api);

    await pass(9000);

    expect(api.check).toHaveBeenCalledTimes(4);
  });

  it('does not start a new check while the last one is still waiting', async () => {
    const check = vi.fn<KioskConnectionApi['check']>().mockImplementation(() => new Promise<ConnectionOutcome>(() => undefined));
    await start({ check });

    await pass(20000);

    expect(check).toHaveBeenCalledTimes(1);
  });

  it('stays online after one failed check', async () => {
    const { result } = await start(fakeApi(ONLINE, OFFLINE));

    await pass(3000);

    expect(result.current).toBe('online');
  });

  it('goes offline after two failed checks in a row', async () => {
    const { result } = await start(fakeApi(ONLINE, OFFLINE, OFFLINE));

    await pass(3000);
    await pass(3000);

    expect(result.current).toBe('offline');
  });

  it('counts failures only when they come one after another', async () => {
    const { result } = await start(fakeApi(ONLINE, OFFLINE, ONLINE, OFFLINE));

    await pass(3000);
    await pass(3000);
    await pass(3000);

    expect(result.current).toBe('online');
  });

  it('keeps saying "checking" after a single failure at the very start', async () => {
    const { result } = await start(fakeApi(OFFLINE, OFFLINE));

    expect(result.current).toBe('checking');
  });

  it('says offline after two failures at the very start', async () => {
    const { result } = await start(fakeApi(OFFLINE, OFFLINE));

    await pass(3000);

    expect(result.current).toBe('offline');
  });

  it('comes back online after one good check', async () => {
    const { result } = await start(fakeApi(OFFLINE, OFFLINE, ONLINE));

    await pass(3000);
    expect(result.current).toBe('offline');

    await pass(3000);
    expect(result.current).toBe('online');
  });

  it('says unauthorized at once when the key is refused', async () => {
    const { result } = await start(fakeApi(UNAUTHORIZED));

    expect(result.current).toBe('unauthorized');
  });

  it('checks only every 30 seconds while unauthorized', async () => {
    const api = fakeApi(UNAUTHORIZED);
    await start(api);

    await pass(29999);
    expect(api.check).toHaveBeenCalledTimes(1);

    await pass(1);
    expect(api.check).toHaveBeenCalledTimes(2);
  });

  it('recovers when the key is accepted again', async () => {
    const { result } = await start(fakeApi(UNAUTHORIZED, ONLINE));

    await pass(30000);

    expect(result.current).toBe('online');
  });

  it('goes back to the fast 3 second checks after recovering', async () => {
    const api = fakeApi(UNAUTHORIZED, ONLINE);
    await start(api);

    await pass(30000);
    expect(api.check).toHaveBeenCalledTimes(2);

    await pass(3000);
    expect(api.check).toHaveBeenCalledTimes(3);
  });

  it('stops checking when the screen goes away', async () => {
    const api = fakeApi(ONLINE);
    const { unmount } = await start(api);

    unmount();
    await pass(10000);

    expect(api.check).toHaveBeenCalledTimes(1);
  });

  it('does not schedule another check if an answer arrives after the screen went away', async () => {
    let answer: (outcome: ConnectionOutcome) => void = () => undefined;
    const check = vi.fn<KioskConnectionApi['check']>().mockImplementation(
      () =>
        new Promise<ConnectionOutcome>((resolve) => {
          answer = resolve;
        }),
    );
    const { unmount } = await start({ check });

    unmount();
    await act(async () => {
      answer(ONLINE);
      await vi.advanceTimersByTimeAsync(10000);
    });

    expect(check).toHaveBeenCalledTimes(1);
  });
});
