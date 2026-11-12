import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { BookingBill } from '../../src/lib/bill';
import { BookingScreen } from '../../src/screens/BookingScreen';
import { renderWithLanguage } from '../helpers/render-with-language';

const BASE: BookingBill = {
  lockerNumber: '10',
  lockerSize: 'small',
  checkInAt: new Date('2026-10-26T04:30:00Z'),
  bookedMinutes: 120,
  overdueMinutes: 0,
  ratePerHourPaise: 4000,
  advancePaidPaise: 8000,
  overduePaise: 0,
  walletBalancePaise: 25000,
};

function setup(overrides: Partial<BookingBill> = {}) {
  const onContinue = vi.fn();
  const onBack = vi.fn();
  const onHelp = vi.fn();
  const view = renderWithLanguage(
    <BookingScreen bill={{ ...BASE, ...overrides }} onContinue={onContinue} onBack={onBack} onHelp={onHelp} />,
  );
  return { onContinue, onBack, onHelp, view, user: userEvent.setup() };
}

function tone(container: HTMLElement): string | undefined {
  return container.querySelector<HTMLElement>('[data-tone]')?.dataset.tone;
}

describe('BookingScreen', () => {
  it('shows a booking with nothing owed', () => {
    const { view } = setup();
    expect(tone(view.container)).toBe('paid');
    expect(screen.getByText('BOOKING FOUND!')).toBeTruthy();
    expect(screen.getByText('Locker #10')).toBeTruthy();
    expect(screen.getByText('Small Size')).toBeTruthy();
    expect(screen.getByText('10:00 AM')).toBeTruthy();
    expect(screen.getByText('2 Hrs')).toBeTruthy();
    expect(screen.getByTestId('bill-status').textContent).toBe('On Time');
    expect(screen.getByText('(0 Hrs extra used)')).toBeTruthy();
    expect(screen.getByText('2 Hrs Total')).toBeTruthy();
    expect(screen.getByText('-₹80')).toBeTruthy();
    expect(screen.getByText('Fully paid in advance')).toBeTruthy();
    expect(screen.getByTestId('bill-total-due').textContent).toBe('₹0');
    expect(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' })).toBeTruthy();
  });

  it('shows the overdue charge when some money is in the wallet', () => {
    const { view } = setup({ overdueMinutes: 120, overduePaise: 8000, walletBalancePaise: 5000 });
    expect(tone(view.container)).toBe('wallet');
    expect(screen.getByTestId('bill-status').textContent).toBe('Delayed');
    expect(screen.getByText('(2 Hrs extra used)')).toBeTruthy();
    expect(screen.getByText('4 Hrs Total')).toBeTruthy();
    expect(screen.getByText('₹160')).toBeTruthy();
    expect(screen.getByText('Extra Time Charge for 2 Hrs')).toBeTruthy();
    expect(screen.getByTestId('bill-total-due').textContent).toBe('₹80');
    expect(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' })).toBeTruthy();
  });

  it('is red when the wallet is empty', () => {
    const { view } = setup({ overdueMinutes: 120, overduePaise: 8000, walletBalancePaise: 0 });
    expect(tone(view.container)).toBe('empty_wallet');
    expect(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' })).toBeTruthy();
  });

  it('writes hours and minutes together', () => {
    setup({ bookedMinutes: 90, overdueMinutes: 150, overduePaise: 10000 });
    expect(screen.getByText('1 Hr 30 Min')).toBeTruthy();
    expect(screen.getByText('2 Hrs 30 Min')).toBeTruthy();
    expect(screen.getByText('4 Hrs Total')).toBeTruthy();
  });

  it('calls continue, back and help', async () => {
    const { onContinue, onBack, onHelp, user } = setup();
    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));
    expect(onContinue).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Go back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Need Help?' }));
    expect(onHelp).toHaveBeenCalledTimes(1);
  });

  it('can be read in Hindi', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'हिंदी' }));
    expect(screen.getByText('बुकिंग मिल गई!')).toBeTruthy();
    expect(screen.getByText('लॉकर #10')).toBeTruthy();
    expect(screen.getByText('2 घंटे')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'लॉकर #10 खोलें' })).toBeTruthy();
  });
});
