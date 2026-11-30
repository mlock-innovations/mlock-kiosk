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

const ON_TIME: BookingBill = {
  lockerNumber: '10',
  lockerSize: 'phone',
  checkInAt: new Date('2026-10-26T04:30:00Z'),
  bookedMinutes: 120,
  overdueMinutes: 0,
  ratePerHourPaise: 4000,
  advancePaidPaise: 8000,
  overduePaise: 0,
  walletBalancePaise: 25000,
};

const UNLOCKED: CheckoutOutcome = {
  kind: 'unlocked',
  result: { lockerNumber: '10', chargedFromWalletPaise: 0, outstandingPaise: 0, walletBalanceAfterPaise: 25000, unlockRequested: true },
};

const HOME = "India's Smart Locker Station";

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

interface Options {
  expiresInSeconds: number;
  getBill?: GetBill;
  checkout?: Checkout;
  unlockedSeconds?: number;
}

function renderFlow(options: Options) {
  const started: StartRetrievalOutcome = { kind: 'started', sessionToken: 'token', expiresInSeconds: options.expiresInSeconds, pinIsTemporary: false };
  const getBill = options.getBill ?? vi.fn<GetBill>().mockResolvedValue({ kind: 'ok', bill: ON_TIME });
  const checkout = options.checkout ?? vi.fn<Checkout>().mockResolvedValue(UNLOCKED);
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={['/mobile']}>
        <KioskRoutes
          startRetrieval={vi.fn().mockResolvedValue(started)}
          getBill={getBill}
          checkout={checkout}
          minSearchMs={0}
          unlockedSeconds={options.unlockedSeconds ?? 1}
        />
      </MemoryRouter>
    </LanguageProvider>,
  );
  return { user: userEvent.setup() };
}

async function tap(user: UserEvent, digits: string): Promise<void> {
  for (const digit of digits) {
    await user.click(screen.getByRole('button', { name: digit }));
  }
}

async function enterNumberAndPin(user: UserEvent): Promise<void> {
  await tap(user, '9876543210');
  await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
  await tap(user, '123456');
  await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
}

describe('when the PIN session runs out', () => {
  it('sends the customer back to Home by themselves from the bill', async () => {
    const { user } = renderFlow({ expiresInSeconds: 1 });
    await enterNumberAndPin(user);
    await screen.findByText('BOOKING FOUND!');

    expect(await screen.findByText(HOME, {}, { timeout: 3000 })).toBeTruthy();
  });

  it('sends the customer back to Home from the close-the-door notice too', async () => {
    const { user } = renderFlow({ expiresInSeconds: 1, getBill: vi.fn<GetBill>().mockResolvedValue({ kind: 'door_open' }) });
    await enterNumberAndPin(user);
    await screen.findByText('Please close the locker door');

    expect(await screen.findByText(HOME, {}, { timeout: 3000 })).toBeTruthy();
  });

  it('does not cut in on the "locker is open" screen', async () => {
    const { user } = renderFlow({ expiresInSeconds: 2, unlockedSeconds: 10 });
    await enterNumberAndPin(user);
    await screen.findByText('BOOKING FOUND!');
    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));
    await screen.findByText('Locker #10 is open');

    await pause(2600);

    expect(screen.getByText('Locker #10 is open')).toBeTruthy();
    expect(screen.queryByText(HOME)).toBeNull();
  }, 10000);

  it('does not pull the customer away while an unlock is on its way', async () => {
    const pending = new Promise<CheckoutOutcome>(() => undefined);
    const { user } = renderFlow({ expiresInSeconds: 1, checkout: vi.fn<Checkout>().mockReturnValue(pending) });
    await enterNumberAndPin(user);
    await screen.findByText('BOOKING FOUND!');
    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));

    await pause(1600);

    expect(screen.queryByText(HOME)).toBeNull();
    expect(screen.getByText('BOOKING FOUND!')).toBeTruthy();
  });
});
