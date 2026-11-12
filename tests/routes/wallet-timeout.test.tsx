import { render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { CheckoutOutcome, KioskApi, StartRetrievalOutcome } from '../../src/api/kiosk-api';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import type { BookingBill } from '../../src/lib/bill';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

type GetBill = KioskApi['getBill'];
type Checkout = KioskApi['checkout'];

const STARTED: StartRetrievalOutcome = { kind: 'started', sessionToken: 'token', expiresInSeconds: 180, pinIsTemporary: false };

const OVERDUE: BookingBill = {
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

const HOME = "India's Smart Locker Station";

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function renderFlow(walletSeconds: number, checkout: Checkout = vi.fn<Checkout>()) {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={['/mobile']}>
        <KioskRoutes
          startRetrieval={vi.fn().mockResolvedValue(STARTED)}
          getBill={vi.fn<GetBill>().mockResolvedValue({ kind: 'ok', bill: OVERDUE })}
          checkout={checkout}
          minSearchMs={0}
          unlockedSeconds={1}
          walletSeconds={walletSeconds}
        />
      </MemoryRouter>
    </LanguageProvider>,
  );
  return { user: userEvent.setup(), checkout };
}

async function tap(user: UserEvent, digits: string): Promise<void> {
  for (const digit of digits) {
    await user.click(screen.getByRole('button', { name: digit }));
  }
}

async function reachWallet(user: UserEvent): Promise<void> {
  await tap(user, '9876543210');
  await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
  await tap(user, '123456');
  await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
  await screen.findByText('BOOKING FOUND!');
  await user.click(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' }));
  await screen.findByText('Payment from your wallet');
}

describe('the payment screen has one minute', () => {
  it('shows the countdown, then sends the customer Home when time runs out', async () => {
    const { user, checkout } = renderFlow(2);
    await reachWallet(user);

    expect(screen.getByText('Please unlock within 2s')).toBeTruthy();
    expect(await screen.findByText(HOME, {}, { timeout: 4000 })).toBeTruthy();
    expect(checkout).not.toHaveBeenCalled();
  });

  it('does not pull the customer away while an unlock is on its way', async () => {
    const pending = new Promise<CheckoutOutcome>(() => undefined);
    const { user } = renderFlow(1, vi.fn<Checkout>().mockReturnValue(pending));
    await reachWallet(user);
    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));

    await pause(1600);

    expect(screen.queryByText(HOME)).toBeNull();
    expect(screen.getByText('Payment from your wallet')).toBeTruthy();
  });

  it('stops the minute when the customer goes back to the bill', async () => {
    const { user } = renderFlow(1);
    await reachWallet(user);
    await user.click(screen.getByRole('button', { name: 'Go back' }));
    await screen.findByText('BOOKING FOUND!');

    await pause(1600);

    expect(screen.queryByText(HOME)).toBeNull();
    expect(screen.getByText('BOOKING FOUND!')).toBeTruthy();
  });
});
