import { describe, expect, it, vi } from 'vitest';
import { createKioskApi, type FetchFn } from '../../src/api/kiosk-api';
import { log } from '../../src/lib/log';

const TOKEN = 'session-token-abc';

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function makeApi(fetchImpl: FetchFn) {
  return createKioskApi({ baseUrl: '/api/v1', fetchImpl, logger: log.child({ component: 'test' }) });
}

const DOOR_STILL_OPEN = { success: false, error: { code: 'DOOR_STILL_OPEN' } };

describe('door still open', () => {
  it('getBill says door_open when the server asks for the door to be closed', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(409, DOOR_STILL_OPEN));

    expect(await makeApi(fetchImpl).getBill(TOKEN)).toEqual({ kind: 'door_open' });
  });

  it('checkout says door_open when the server asks for the door to be closed', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(409, DOOR_STILL_OPEN));

    expect(await makeApi(fetchImpl).checkout(TOKEN)).toEqual({ kind: 'door_open' });
  });

  it('any other refusal stays unavailable', async () => {
    const fetchImpl = vi.fn<FetchFn>().mockResolvedValue(reply(409, { success: false, error: { code: 'DOOR_NOT_OPENED' } }));

    expect(await makeApi(fetchImpl).getBill(TOKEN)).toEqual({ kind: 'unavailable' });
  });
});
