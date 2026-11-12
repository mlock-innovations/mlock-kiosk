import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ConnectionOutcome, KioskConnectionApi } from '../../src/api/kiosk-connection-api';
import { useKioskConnection } from '../../src/connection/use-kiosk-connection';
import type { Logger } from '../../src/lib/logger/logger';

// What the connection hook writes to the log: one line each time the verdict changes, and nothing otherwise.

const ONLINE: ConnectionOutcome = { kind: 'online' };
const OFFLINE: ConnectionOutcome = { kind: 'offline' };
const UNAUTHORIZED: ConnectionOutcome = { kind: 'unauthorized' };

interface Line {
  readonly level: string;
  readonly event: string;
  readonly message: string;
  readonly context: Record<string, unknown> | undefined;
}

/** A logger that keeps what it is given in a list, so a test can look at it. */
function recordingLogger() {
  const lines: Line[] = [];
  const write = (level: string) => (event: string, message: string, context?: Record<string, unknown>) => {
    lines.push({ level, event, message, context });
  };
  const logger: Logger = {
    debug: write('debug'),
    info: write('info'),
    warn: write('warn'),
    error: write('error'),
    child: () => logger,
    recent: () => [],
  };
  return { logger, lines };
}

function fakeApi(...answers: ConnectionOutcome[]): KioskConnectionApi {
  let index = 0;
  return {
    check: () => {
      const answer = answers[Math.min(index, answers.length - 1)] ?? OFFLINE;
      index += 1;
      return Promise.resolve(answer);
    },
  };
}

async function pass(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function start(api: KioskConnectionApi, logger: Logger) {
  const view = renderHook(() => useKioskConnection(api, logger));
  await pass(0);
  return view;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('what the connection check writes to the log', () => {
  it('writes one line when the first answer arrives', async () => {
    const { logger, lines } = recordingLogger();

    await start(fakeApi(ONLINE), logger);

    expect(lines.map((line) => [line.level, line.event, line.context])).toEqual([
      ['info', 'connection.state_changed', { from: 'checking', to: 'online' }],
    ]);
  });

  it('writes nothing more while the answers stay the same', async () => {
    const { logger, lines } = recordingLogger();
    await start(fakeApi(ONLINE), logger);

    await pass(9000);

    expect(lines).toHaveLength(1);
  });

  it('writes nothing for a single failed check', async () => {
    const { logger, lines } = recordingLogger();
    await start(fakeApi(ONLINE, OFFLINE), logger);

    await pass(3000);

    expect(lines).toHaveLength(1);
  });

  it('writes a warning when the connection is lost', async () => {
    const { logger, lines } = recordingLogger();
    await start(fakeApi(ONLINE, OFFLINE, OFFLINE), logger);

    await pass(3000);
    await pass(3000);

    expect(lines.map((line) => [line.level, line.context])).toEqual([
      ['info', { from: 'checking', to: 'online' }],
      ['warn', { from: 'online', to: 'offline' }],
    ]);
  });

  it('writes one line when the connection comes back, and no more while it stays', async () => {
    const { logger, lines } = recordingLogger();
    await start(fakeApi(OFFLINE, OFFLINE, ONLINE), logger);

    await pass(3000);
    await pass(3000);
    await pass(9000);

    expect(lines.map((line) => [line.level, line.context])).toEqual([
      ['warn', { from: 'checking', to: 'offline' }],
      ['info', { from: 'offline', to: 'online' }],
    ]);
  });

  it('writes a line when the key is refused', async () => {
    const { logger, lines } = recordingLogger();

    await start(fakeApi(UNAUTHORIZED), logger);

    expect(lines.map((line) => line.context)).toEqual([{ from: 'checking', to: 'unauthorized' }]);
  });
});
