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
const OVERDUE: BookingBill = { ...ON_TIME, overdueMinutes: 120, overduePaise: 8000, walletBalancePaise: 5000 };

const UNLOCKED: CheckoutOutcome = {
  kind: 'unlocked',
  result: { lockerNumber: '10', chargedFromWalletPaise: 5000, outstandingPaise: 3000, walletBalanceAfterPaise: 0, unlockRequested: true },
};

const HOME = "India's Smart Locker Station";

interface Options {
  getBill?: GetBill;
  checkout?: Checkout;
}

function renderFlow(options: Options = {}, path = '/mobile') {
  const getBill = options.getBill ?? vi.fn<GetBill>().mockResolvedValue({ kind: 'ok', bill: ON_TIME });
  const checkout = options.checkout ?? vi.fn<Checkout>().mockResolvedValue(UNLOCKED);
  const startRetrieval = vi.fn().mockResolvedValue(STARTED);
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <KioskRoutes startRetrieval={startRetrieval} getBill={getBill} checkout={checkout} minSearchMs={0} unlockedSeconds={1} />
      </MemoryRouter>
    </LanguageProvider>,
  );
  return { user: userEvent.setup(), getBill, checkout };
}

async function tap(user: UserEvent, digits: string): Promise<void> {
  for (const digit of digits) {
    await user.click(screen.getByRole('button', { name: digit }));
  }
}

async function reachBill(user: UserEvent): Promise<void> {
  await tap(user, '9876543210');
  await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
  await tap(user, '123456');
  await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
  await screen.findByText('BOOKING FOUND!');
}

describe('the bill step', () => {
  it('shows the bill for the PIN session once the PIN is accepted', async () => {
    const { user, getBill } = renderFlow();

    await reachBill(user);

    expect(getBill).toHaveBeenCalledWith('token');
    expect(screen.getByText('Locker #10')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' })).toBeTruthy();
  });

  it.each(['unavailable', 'session_ended'] as const)('says "We couldn\'t check your booking" when the bill cannot be loaded (%s)', async (kind) => {
    const { user } = renderFlow({ getBill: vi.fn<GetBill>().mockResolvedValue({ kind }) });

    await tap(user, '9876543210');
    await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
    await tap(user, '123456');
    await user.click(screen.getByRole('button', { name: 'CONTINUE' }));

    expect(await screen.findByText("We couldn't check your booking")).toBeTruthy();
  });
});

describe('unlocking when nothing is overdue', () => {
  it('unlocks straight from the bill and shows which locker opened', async () => {
    const { user, checkout } = renderFlow();
    await reachBill(user);

    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));

    expect(await screen.findByText('Locker #10 is open')).toBeTruthy();
    expect(checkout).toHaveBeenCalledTimes(1);
    expect(checkout).toHaveBeenCalledWith('token');
    expect(screen.queryByText('Payment from your wallet')).toBeNull();
  });

  it('goes back to Home by itself after the countdown', async () => {
    const { user } = renderFlow();
    await reachBill(user);
    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));
    await screen.findByText('Locker #10 is open');

    expect(await screen.findByText(HOME, {}, { timeout: 4000 })).toBeTruthy();
  });
});

describe('unlocking when overtime is owed', () => {
  it('goes through the wallet screen, then unlocks', async () => {
    const { user, checkout } = renderFlow({ getBill: vi.fn<GetBill>().mockResolvedValue({ kind: 'ok', bill: OVERDUE }) });
    await reachBill(user);

    await user.click(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' }));
    expect(await screen.findByText('Payment from your wallet')).toBeTruthy();
    expect(checkout).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));
    expect(await screen.findByText('Locker #10 is open')).toBeTruthy();
    expect(checkout).toHaveBeenCalledTimes(1);
  });

  it('goes back from the wallet screen to the bill', async () => {
    const { user } = renderFlow({ getBill: vi.fn<GetBill>().mockResolvedValue({ kind: 'ok', bill: OVERDUE }) });
    await reachBill(user);
    await user.click(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' }));
    await screen.findByText('Payment from your wallet');

    await user.click(screen.getByRole('button', { name: 'Go back' }));

    expect(await screen.findByText('BOOKING FOUND!')).toBeTruthy();
  });
});

describe('when unlocking goes wrong', () => {
  it('sends one request even if the button is tapped twice', async () => {
    const pending = new Promise<CheckoutOutcome>(() => undefined);
    const { user, checkout } = renderFlow({ checkout: vi.fn<Checkout>().mockReturnValue(pending) });
    await reachBill(user);

    await user.dblClick(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));

    expect(checkout).toHaveBeenCalledTimes(1);
  });

  it('keeps the visit open after a failure, so Try again unlocks without starting over', async () => {
    const checkout = vi.fn<Checkout>().mockResolvedValueOnce({ kind: 'unavailable' }).mockResolvedValueOnce(UNLOCKED);
    const { user } = renderFlow({ checkout });
    await reachBill(user);

    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));
    expect(await screen.findByText("We couldn't unlock your locker")).toBeTruthy();
    expect(screen.getByText('Please try again. You will not be charged twice.')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'TRY AGAIN' }));
    expect(await screen.findByText('BOOKING FOUND!')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));
    expect(await screen.findByText('Locker #10 is open')).toBeTruthy();
    expect(checkout).toHaveBeenCalledTimes(2);
    expect(checkout).toHaveBeenLastCalledWith('token');
  });

  it('tells the customer when the session has ended, and goes Home', async () => {
    const { user } = renderFlow({ checkout: vi.fn<Checkout>().mockResolvedValue({ kind: 'session_ended' }) });
    await reachBill(user);

    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));

    expect(await screen.findByText('Session ended')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'BACK TO HOME' }));
    expect(screen.getByText(HOME)).toBeTruthy();
  });

  it('treats an unexpected crash of the unlock as a failure', async () => {
    const { user } = renderFlow({ checkout: vi.fn<Checkout>().mockRejectedValue(new Error('boom')) });
    await reachBill(user);

    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));

    expect(await screen.findByText("We couldn't unlock your locker")).toBeTruthy();
  });
});

describe('screens that need a visit in progress', () => {
  it.each(['/booking', '/wallet', '/unlocked'])('sends a visitor who reaches %s without a visit back to Home', (path) => {
    renderFlow({}, path);
    expect(screen.getByText(HOME)).toBeTruthy();
  });
});
