import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { IdleScreen } from '../../src/screens/IdleScreen';

function renderScreen(onWake: () => void, stepSeconds?: number) {
  render(
    <LanguageProvider>
      {stepSeconds === undefined ? <IdleScreen onWake={onWake} /> : <IdleScreen onWake={onWake} stepSeconds={stepSeconds} />}
    </LanguageProvider>,
  );
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

describe('IdleScreen', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts with step 1 and invites a touch', () => {
    renderScreen(vi.fn());

    expect(screen.getByText('Store your bag')).toBeTruthy();
    expect(screen.getByText('Book a locker in the MLock app, then put your bag inside.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Touch anywhere to start' })).toBeTruthy();
  });

  it('moves through the three steps every 5 seconds and loops', () => {
    renderScreen(vi.fn());

    advance(5000);
    expect(screen.getByText('Pay and track in the app')).toBeTruthy();
    expect(screen.getByText('Your time and charges stay in your MLock app.')).toBeTruthy();

    advance(5000);
    expect(screen.getByText('Collect it here')).toBeTruthy();
    expect(screen.getByText('Enter your mobile number and PIN on this screen to open your locker.')).toBeTruthy();

    advance(5000);
    expect(screen.getByText('Store your bag')).toBeTruthy();
  });

  it('uses the step time it is given', () => {
    renderScreen(vi.fn(), 2);

    advance(2000);

    expect(screen.getByText('Pay and track in the app')).toBeTruthy();
  });

  it('wakes up with one touch anywhere, once per touch', () => {
    const onWake = vi.fn();
    renderScreen(onWake);

    fireEvent.click(screen.getByRole('button', { name: 'Touch anywhere to start' }));

    expect(onWake).toHaveBeenCalledTimes(1);
  });
});
