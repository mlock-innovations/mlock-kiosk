import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useRestartPending } from '../../src/restart/use-restart-pending';

// Whether an admin asked for a restart, judged from the number the server keeps sending.

function setup(first: number | null) {
  return renderHook(({ number }) => useRestartPending(number), { initialProps: { number: first } });
}

describe('knowing that a restart was asked for', () => {
  it('is not pending before the server has said anything', () => {
    const { result } = setup(null);

    expect(result.current).toBe(false);
  });

  it('does not count the first number it sees as a request', () => {
    const { result } = setup(4);

    expect(result.current).toBe(false);
  });

  it('is not pending while the number stays the same', () => {
    const { result, rerender } = setup(4);

    rerender({ number: 4 });
    rerender({ number: 4 });

    expect(result.current).toBe(false);
  });

  it('becomes pending when the number goes up', () => {
    const { result, rerender } = setup(4);

    rerender({ number: 5 });

    expect(result.current).toBe(true);
  });

  it('stays pending until the page restarts, even if the server later sends no number', () => {
    const { result, rerender } = setup(4);

    rerender({ number: 5 });
    rerender({ number: null });

    expect(result.current).toBe(true);
  });

  it('ignores a number lower than the one it started with', () => {
    const { result, rerender } = setup(4);

    rerender({ number: 2 });

    expect(result.current).toBe(false);
  });

  it('takes the first number it sees later as its start, not as a request', () => {
    const { result, rerender } = setup(null);

    rerender({ number: 9 });
    expect(result.current).toBe(false);

    rerender({ number: 10 });
    expect(result.current).toBe(true);
  });
});
