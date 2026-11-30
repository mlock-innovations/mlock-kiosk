import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { log } from '../lib/log';

/** The route of the idle screen in KioskRoutes. If that route is ever renamed, rename it here too, or restarts will never happen. */
const IDLE_PATH = '/idle';

function reloadPage(): void {
  window.location.reload();
}

interface RestartWhenIdleProps {
  /** True once an admin has asked the kiosks to restart. */
  readonly pending: boolean;
  /** Restarts the page. Only tests pass their own. */
  readonly reload?: () => void;
}

/**
 * Draws nothing. Restarts the page when a restart was asked for and the idle screen is showing, so nobody is ever cut off
 * in the middle of a visit. On any other screen it waits, however long that takes: every screen ends up at the idle screen
 * once nobody touches it.
 */
export function RestartWhenIdle({ pending, reload = reloadPage }: RestartWhenIdleProps): null {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!pending || pathname !== IDLE_PATH) return;
    log.info('kiosk.restart', 'A restart was asked for and the screen is idle, restarting');
    reload();
  }, [pending, pathname, reload]);

  return null;
}
