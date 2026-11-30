import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { UnlockedScreen } from '../../src/screens/UnlockedScreen';

function renderScreen(onDone: () => void, seconds?: number) {
  render(
    <LanguageProvider>
      {seconds === undefined ? <UnlockedScreen lockerNumber="A-07" onDone={onDone} /> : <UnlockedScreen lockerNumber="A-07" onDone={onDone} seconds={seconds} />}
    </LanguageProvider>,
  );
}

describe('UnlockedScreen', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('tells the customer which locker is open and what to do', () => {
    renderScreen(vi.fn());

    expect(screen.getByText('Locker #A-07 is open')).toBeTruthy();
    expect(screen.getByText('Please collect your belongings and close the door.')).toBeTruthy();
  });

  it('counts down 5 seconds by default', () => {
    renderScreen(vi.fn());
    expect(screen.getByText('Returning to the home screen in 5s')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.getByText('Returning to the home screen in 3s')).toBeTruthy();
  });

  it('goes Home exactly once when the countdown ends', () => {
    const onDone = vi.fn();
    renderScreen(onDone, 3);

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onDone).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onDone).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
