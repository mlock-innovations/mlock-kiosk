import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../../src/components/ErrorBoundary';
import { createLogger, type LogEntry } from '../../src/lib/logger/logger';

interface BombProps {
  armed: { current: boolean };
}

function Bomb({ armed }: BombProps) {
  if (armed.current) throw new Error('boom');
  return <p>all good</p>;
}

function setup() {
  const entries: LogEntry[] = [];
  const logger = createLogger({ sinks: [(entry) => entries.push(entry)], minLevel: 'debug' });
  return { entries, logger };
}

describe('ErrorBoundary', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // React prints caught errors to the console; keep the test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders its children when nothing is wrong', () => {
    const { logger } = setup();
    render(
      <ErrorBoundary logger={logger}>
        <p>fine</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('fine')).toBeTruthy();
  });

  it('shows the calm error screen and logs the crash once', () => {
    const { entries, logger } = setup();
    render(
      <ErrorBoundary logger={logger}>
        <Bomb armed={{ current: true }} />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Something went wrong')).toBeTruthy();
    expect(entries).toHaveLength(1);
    expect(entries[0]?.event).toBe('ui.render_crash');
    expect(entries[0]?.message).toBe('boom');
  });

  it('recovers by itself after 3 seconds', () => {
    const { logger } = setup();
    const armed = { current: true };
    render(
      <ErrorBoundary logger={logger}>
        <Bomb armed={armed} />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toBeTruthy();

    armed.current = false;
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText('all good')).toBeTruthy();
  });

  it('reloads the page after 3 crashes within a minute', () => {
    const { entries, logger } = setup();
    const reload = vi.fn();
    render(
      <ErrorBoundary logger={logger} reload={reload}>
        <Bomb armed={{ current: true }} />
      </ErrorBoundary>,
    );
    expect(reload).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(reload).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(reload).toHaveBeenCalledTimes(1);
    expect(entries.some((entry) => entry.event === 'ui.crash_loop_reload')).toBe(true);
  });
});
