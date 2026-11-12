import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import type { BookingBill } from '../../src/lib/bill';
import { WalletScreen } from '../../src/screens/WalletScreen';

const BILL: BookingBill = {
  lockerNumber: '10',
  lockerSize: 'phone',
  checkInAt: new Date('2026-10-26T04:30:00Z'),
  bookedMinutes: 60,
  overdueMinutes: 9,
  ratePerHourPaise: 6000,
  advancePaidPaise: 6000,
  overduePaise: 900,
  walletBalancePaise: 0,
};

interface Props {
  onExpire?: () => void;
  seconds?: number;
}

function renderScreen({ onExpire, seconds }: Props = {}) {
  return render(
    <LanguageProvider>
      <WalletScreen
        bill={BILL}
        onUnlock={vi.fn()}
        onBack={vi.fn()}
        onHelp={vi.fn()}
        {...(onExpire ? { onExpire } : {})}
        {...(seconds !== undefined ? { seconds } : {})}
      />
    </LanguageProvider>,
  );
}

describe('WalletScreen countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows no countdown when no expiry is given', () => {
    renderScreen();

    act(() => {
      vi.advanceTimersByTime(120_000);
    });

    expect(screen.queryByText(/Please unlock within/)).toBeNull();
  });

  it('counts down 60 seconds by default', () => {
    renderScreen({ onExpire: vi.fn() });
    expect(screen.getByText('Please unlock within 60s')).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(screen.getByText('Please unlock within 58s')).toBeTruthy();
  });

  it('calls onExpire exactly once when the time is up', () => {
    const onExpire = vi.fn();
    renderScreen({ onExpire, seconds: 3 });

    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(onExpire).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(onExpire).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(10_000);
    });
    expect(onExpire).toHaveBeenCalledTimes(1);
  });

  it('stops counting once the customer has left the screen', () => {
    const onExpire = vi.fn();
    const { unmount } = renderScreen({ onExpire, seconds: 3 });
    unmount();

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(onExpire).not.toHaveBeenCalled();
  });
});
