import { useEffect, useRef } from 'react';
import { log } from '../lib/log';

/** How long Home waits untouched before the idle animation starts. Later this comes from the admin panel. */
export const IDLE_START_SECONDS = 30;

/** How long the mobile number, PIN and no-booking notice screens wait untouched before the idle screen starts. */
export const QUIET_IDLE_SECONDS = 60;

/** How long the Help screen waits untouched before the idle screen starts. */
export const HELP_IDLE_SECONDS = 60;

const TOUCH_EVENTS = ['pointerdown', 'keydown'] as const;

/**
 * Calls onIdle once nobody has touched the screen for `seconds`. Every touch or key press anywhere restarts the wait.
 * The wait stops when the screen using this hook goes away.
 */
export function useIdleStart(seconds: number, onIdle: () => void, enabled = true): void {
  // The latest onIdle, so a new function on each render never restarts the wait.
  const onIdleRef = useRef(onIdle);
  useEffect(() => {
    onIdleRef.current = onIdle;
  });

  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const arm = (): void => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        log.info('kiosk.idle_start', 'The screen was left untouched, starting the idle animation');
        onIdleRef.current();
      }, seconds * 1000);
    };

    arm();
    for (const name of TOUCH_EVENTS) {
      document.addEventListener(name, arm, true);
    }

    return () => {
      clearTimeout(timer);
      for (const name of TOUCH_EVENTS) {
        document.removeEventListener(name, arm, true);
      }
    };
  }, [seconds, enabled]);
}
