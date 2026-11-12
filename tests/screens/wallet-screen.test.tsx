import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import type { BookingBill } from '../../src/lib/bill';
import { formatPaise } from '../../src/lib/money';
import { WalletScreen } from '../../src/screens/WalletScreen';

const BILL: BookingBill = {
  lockerNumber: '10',
  lockerSize: 'phone',
  checkInAt: new Date('2026-10-26T04:30:00Z'),
  bookedMinutes: 120,
  overdueMinutes: 120,
  ratePerHourPaise: 4000,
  advancePaidPaise: 8000,
  overduePaise: 8000,
  walletBalancePaise: 5000,
};

function renderScreen(bill: BookingBill, handlers: { onUnlock?: () => void; onBack?: () => void; onHelp?: () => void } = {}) {
  render(
    <LanguageProvider>
      <WalletScreen bill={bill} onUnlock={handlers.onUnlock ?? vi.fn()} onBack={handlers.onBack ?? vi.fn()} onHelp={handlers.onHelp ?? vi.fn()} />
    </LanguageProvider>,
  );
}

const text = (id: string): string | null => screen.getByTestId(id).textContent;

describe('WalletScreen', () => {
  it('takes the whole wallet and turns the rest into an outstanding charge when the wallet is not enough', () => {
    renderScreen(BILL);

    expect(screen.getByText('Payment from your wallet')).toBeTruthy();
    expect(text('wallet-overdue')).toBe(formatPaise(8000));
    expect(text('wallet-balance')).toBe(formatPaise(5000));
    expect(text('wallet-taken')).toBe(`-${formatPaise(5000)}`);
    expect(text('wallet-after')).toBe(formatPaise(0));
    expect(screen.getByTestId('outstanding-notice')).toBeTruthy();
    expect(screen.getByText(`${formatPaise(3000)} will be added to your outstanding charges`)).toBeTruthy();
    expect(screen.getByText('Please pay it in the MLock app before your next booking.')).toBeTruthy();
    expect(screen.queryByTestId('wallet-covers')).toBeNull();
  });

  it('shows no outstanding charge when the wallet covers everything', () => {
    renderScreen({ ...BILL, walletBalancePaise: 25000 });

    expect(text('wallet-taken')).toBe(`-${formatPaise(8000)}`);
    expect(text('wallet-after')).toBe(formatPaise(17000));
    expect(screen.getByTestId('wallet-covers')).toBeTruthy();
    expect(screen.getByText('Your wallet covers the full amount.')).toBeTruthy();
    expect(screen.queryByTestId('outstanding-notice')).toBeNull();
  });

  it('puts the whole overdue amount into outstanding charges when the wallet is empty', () => {
    renderScreen({ ...BILL, walletBalancePaise: 0 });

    expect(text('wallet-taken')).toBe(formatPaise(0));
    expect(text('wallet-after')).toBe(formatPaise(0));
    expect(screen.getByText(`${formatPaise(8000)} will be added to your outstanding charges`)).toBeTruthy();
  });

  it('offers no way to pay by UPI or card', () => {
    renderScreen(BILL);

    expect(screen.queryByText(/upi/i)).toBeNull();
    expect(screen.queryByText(/scan/i)).toBeNull();
    expect(screen.queryByText(/qr/i)).toBeNull();
  });

  it('unlocks the locker with the big button, which names the locker', async () => {
    const onUnlock = vi.fn();
    renderScreen(BILL, { onUnlock });

    await userEvent.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));

    expect(onUnlock).toHaveBeenCalledTimes(1);
  });

  it('goes back and asks for help', async () => {
    const onBack = vi.fn();
    const onHelp = vi.fn();
    renderScreen(BILL, { onBack, onHelp });

    await userEvent.click(screen.getByRole('button', { name: 'Go back' }));
    await userEvent.click(screen.getByRole('button', { name: 'Need Help?' }));

    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onHelp).toHaveBeenCalledTimes(1);
  });
});
