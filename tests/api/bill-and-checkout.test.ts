import { describe, expect, it, vi } from 'vitest';
import { createKioskApi, type FetchFn } from '../../src/api/kiosk-api';
import { log } from '../../src/lib/log';

const BASE = '/api/v1';
const TOKEN = 'session-token-abc';

const BILL_DATA = {
  lockerNumber: 'A-07',
  lockerSize: 'phone',
  checkInAt: '2026-10-26T04:30:00.000Z',
  bookedMinutes: 120,
  overdueMinutes: 60,
  ratePerHourPaise: 4000,
  advancePaidPaise: 8000,
  overduePaise: 4000,
  walletBalancePaise: 2500,
};

const CHECKOUT_DATA = {
  lockerNumber: 'A-07',
  chargedFromWalletPaise: 2500,
  outstandingPaise: 1500,
  walletBalanceAfterPaise: 0,
  unlockRequested: true,
};

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function makeApi(fetchImpl: FetchFn) {
  return createKioskApi({ baseUrl: BASE, fetchImpl, logger: log.child({ component: 'test' }) });
}

describe('getBill', () => {
  it('asks the server for the bill with the customer session, and understands the answer', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, { success: true, data: BILL_DATA }));

    const outcome = await makeApi(fetchImpl).getBill(TOKEN);

    expect(outcome).toEqual({
      kind: 'ok',
      bill: { ...BILL_DATA, checkInAt: new Date('2026-10-26T04:30:00.000Z') },
    });
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe('/api/v1/kiosk/booking');
    expect(init?.method).toBe('GET');
    expect(init?.headers).toEqual({ 'x-kiosk-session': TOKEN });
    expect(init?.cache).toBe('no-store');
  });

  it('says the session ended when the server no longer knows it', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(401, { success: false, error: { code: 'KIOSK_SESSION_INVALID' } }));

    expect(await makeApi(fetchImpl).getBill(TOKEN)).toEqual({ kind: 'session_ended' });
  });

  it('says unavailable when the server has a problem', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(500, { success: false, error: { code: 'INTERNAL_ERROR' } }));

    expect(await makeApi(fetchImpl).getBill(TOKEN)).toEqual({ kind: 'unavailable' });
  });

  it('says unavailable when the server cannot be reached', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockRejectedValue(new TypeError('network down'));

    expect(await makeApi(fetchImpl).getBill(TOKEN)).toEqual({ kind: 'unavailable' });
  });

  it('says unavailable when the answer is not what was promised', async () => {
    const broken = [
      { success: true, data: { ...BILL_DATA, overduePaise: -5 } },
      { success: true, data: { ...BILL_DATA, overduePaise: 12.5 } },
      { success: true, data: { ...BILL_DATA, lockerSize: 'huge' } },
      { success: true, data: { ...BILL_DATA, checkInAt: 'not a date' } },
      { success: true, data: { lockerNumber: 'A-07' } },
    ];
    for (const body of broken) {
      const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, body));
      expect(await makeApi(fetchImpl).getBill(TOKEN)).toEqual({ kind: 'unavailable' });
    }
  });
});

describe('checkout', () => {
  it('asks the server to take the payment and unlock, with the customer session', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, { success: true, data: CHECKOUT_DATA }));

    const outcome = await makeApi(fetchImpl).checkout(TOKEN);

    expect(outcome).toEqual({ kind: 'unlocked', result: CHECKOUT_DATA });
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    expect(url).toBe('/api/v1/kiosk/checkout');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({ 'x-kiosk-session': TOKEN });
    expect(init?.cache).toBe('no-store');
  });

  it('says the session ended when the server no longer knows it', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(401, { success: false, error: { code: 'KIOSK_SESSION_INVALID' } }));

    expect(await makeApi(fetchImpl).checkout(TOKEN)).toEqual({ kind: 'session_ended' });
  });

  it('says unavailable when the server refuses, for example the door was never opened', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(409, { success: false, error: { code: 'DOOR_NOT_OPENED' } }));

    expect(await makeApi(fetchImpl).checkout(TOKEN)).toEqual({ kind: 'unavailable' });
  });

  it('says unavailable when the server cannot be reached', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockRejectedValue(new TypeError('network down'));

    expect(await makeApi(fetchImpl).checkout(TOKEN)).toEqual({ kind: 'unavailable' });
  });

  it('says unavailable when the answer is not what was promised', async () => {
    const broken = [
      { success: true, data: { ...CHECKOUT_DATA, outstandingPaise: -1 } },
      { success: true, data: { ...CHECKOUT_DATA, unlockRequested: 'yes' } },
      { success: true, data: {} },
    ];
    for (const body of broken) {
      const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(200, body));
      expect(await makeApi(fetchImpl).checkout(TOKEN)).toEqual({ kind: 'unavailable' });
    }
  });

  it('never writes the session token into the logs', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const fetchImpl = vi.fn<FetchFn>().mockRejectedValue(new TypeError('network down'));

    await makeApi(fetchImpl).checkout(TOKEN);

    const written = [...warn.mock.calls, ...error.mock.calls, ...info.mock.calls].flat().map(String).join(' ');
    expect(written).not.toContain(TOKEN);
    vi.restoreAllMocks();
  });
});
