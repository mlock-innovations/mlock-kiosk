import { afterEach, describe, expect, it } from 'vitest';
import { installKioskLockdown } from '../../src/lib/kiosk-lockdown';

function fire(event: Event): boolean {
  document.dispatchEvent(event);
  return event.defaultPrevented;
}

describe('installKioskLockdown', () => {
  let remove: (() => void) | undefined;

  afterEach(() => {
    remove?.();
    remove = undefined;
  });

  it('blocks the context menu, dragging and text selection', () => {
    remove = installKioskLockdown(document);
    expect(fire(new Event('contextmenu', { cancelable: true }))).toBe(true);
    expect(fire(new Event('dragstart', { cancelable: true }))).toBe(true);
    expect(fire(new Event('selectstart', { cancelable: true }))).toBe(true);
  });

  it('blocks pinch-style zoom (wheel with ctrl) but not a normal wheel', () => {
    remove = installKioskLockdown(document);
    expect(fire(new WheelEvent('wheel', { ctrlKey: true, cancelable: true }))).toBe(true);
    expect(fire(new WheelEvent('wheel', { ctrlKey: false, cancelable: true }))).toBe(false);
  });

  it('stops blocking after the returned cleanup function runs', () => {
    const cleanup = installKioskLockdown(document);
    cleanup();
    expect(fire(new Event('contextmenu', { cancelable: true }))).toBe(false);
  });
});
