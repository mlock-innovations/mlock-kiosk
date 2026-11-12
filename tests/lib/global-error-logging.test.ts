import { describe, expect, it } from 'vitest';
import { installGlobalErrorLogging } from '../../src/lib/global-error-logging';
import { createLogger, type LogEntry } from '../../src/lib/logger/logger';

function setup() {
  const entries: LogEntry[] = [];
  const logger = createLogger({ sinks: [(entry) => entries.push(entry)], minLevel: 'debug' });
  const target = new EventTarget();
  const remove = installGlobalErrorLogging(target, logger);
  return { entries, target, remove };
}

describe('installGlobalErrorLogging', () => {
  it('logs uncaught errors', () => {
    const { entries, target } = setup();
    target.dispatchEvent(
      new ErrorEvent('error', { message: 'boom', filename: 'app.js', lineno: 3, colno: 7, error: new Error('boom') }),
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]?.level).toBe('error');
    expect(entries[0]?.event).toBe('window.error');
    expect(entries[0]?.message).toBe('boom');
    expect(entries[0]?.context['line']).toBe(3);
  });

  it('logs unhandled promise rejections with an Error reason', () => {
    const { entries, target } = setup();
    target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new Error('nope') }));
    expect(entries[0]?.event).toBe('window.unhandled_rejection');
    expect(entries[0]?.message).toBe('nope');
  });

  it('logs unhandled promise rejections with a plain reason', () => {
    const { entries, target } = setup();
    target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: 'plain text' }));
    expect(entries[0]?.message).toBe('plain text');
  });

  it('stops logging after the returned cleanup function runs', () => {
    const { entries, target, remove } = setup();
    remove();
    target.dispatchEvent(new ErrorEvent('error', { message: 'late', error: new Error('late') }));
    expect(entries).toHaveLength(0);
  });
});
