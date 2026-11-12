import { useEffect, useState } from 'react';
import type { KioskConnectionApi } from '../api/kiosk-connection-api';
import { log } from '../lib/log';
import type { Logger } from '../lib/logger/logger';

/**
 *  - checking: no answer yet, or not enough failures yet to be sure.
 *  - online: the server answered and accepts this station.
 *  - offline: the server could not be reached several times in a row.
 *  - unauthorized: the server answered but refused this station's key.
 */
export type ConnectionState = 'checking' | 'online' | 'offline' | 'unauthorized';

const CHECK_EVERY_MS = 3000;
const CHECK_EVERY_WHEN_UNAUTHORIZED_MS = 30000;
/** One lost answer is not enough to cover the screen while someone is typing. */
const FAILURES_BEFORE_OFFLINE = 2;

const defaultLogger = log.child({ component: 'kiosk-connection' });

/** Keeps checking that the server can be reached and says what the latest verdict is. */
export function useKioskConnection(api: KioskConnectionApi, logger: Logger = defaultLogger): ConnectionState {
  const [state, setState] = useState<ConnectionState>('checking');

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    let current: ConnectionState = 'checking';

    function change(next: ConnectionState): void {
      if (next === current) return;
      const previous = current;
      current = next;
      setState(next);
      const context = { from: previous, to: next };
      if (next === 'offline') {
        logger.warn('connection.state_changed', 'The kiosk lost its connection to the server', context);
      } else {
        logger.info('connection.state_changed', 'The kiosk connection state changed', context);
      }
    }

    async function runCheck(): Promise<void> {
      const outcome = await api.check();
      if (stopped) return;

      if (outcome.kind === 'online') {
        failures = 0;
        change('online');
      } else if (outcome.kind === 'unauthorized') {
        failures = 0;
        change('unauthorized');
      } else {
        failures += 1;
        if (failures >= FAILURES_BEFORE_OFFLINE) change('offline');
      }

      const wait = outcome.kind === 'unauthorized' ? CHECK_EVERY_WHEN_UNAUTHORIZED_MS : CHECK_EVERY_MS;
      timer = setTimeout(() => {
        void runCheck();
      }, wait);
    }

    void runCheck();

    return () => {
      stopped = true;
      if (timer !== undefined) clearTimeout(timer);
    };
  }, [api, logger]);

  return state;
}
