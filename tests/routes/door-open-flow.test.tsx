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

const UNLOCKED: CheckoutOutcome = {
  kind: 'unlocked',
  result: { lockerNumber: '10', chargedFromWalletPaise: 0, outstandingPaise: 0, walletBalanceAfterPaise: 25000, unlockRequested: true },
};

const HOME = "India's Smart Locker Station";
const TITLE = 'Please close the locker door';

function renderFlow(getBill: GetBill, checkout: Checkout = vi.fn<Checkout>().mockResolvedValue(UNLOCKED)) {
  const startRetrieval = vi.fn().mockResolvedValue(STARTED);
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={['/mobile']}>
        <KioskRoutes startRetrieval={startRetrieval} getBill={getBill} checkout={checkout} minSearchMs={0} unlockedSeconds={1} />
      </MemoryRouter>
    </LanguageProvider>,
  );
  return { user: userEvent.setup(), startRetrieval, checkout };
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

describe('the door is still open when the bill is asked for', () => {
  it('shows "Please close the locker door" instead of the bill', async () => {
    const { user } = renderFlow(vi.fn<GetBill>().mockResolvedValue({ kind: 'door_open' }));

    await enterNumberAndPin(user);

    expect(await screen.findByText(TITLE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'CHECK AGAIN' })).toBeTruthy();
    expect(screen.queryByText('BOOKING FOUND!')).toBeNull();
  });

  it('shows the bill after the door is closed and CHECK AGAIN is tapped, without asking for the PIN again', async () => {
    const getBill = vi.fn<GetBill>().mockResolvedValueOnce({ kind: 'door_open' }).mockResolvedValueOnce({ kind: 'ok', bill: ON_TIME });
    const { user, startRetrieval } = renderFlow(getBill);
    await enterNumberAndPin(user);
    await screen.findByText(TITLE);

    await user.click(screen.getByRole('button', { name: 'CHECK AGAIN' }));

    expect(await screen.findByText('BOOKING FOUND!')).toBeTruthy();
    expect(getBill).toHaveBeenCalledTimes(2);
    expect(getBill).toHaveBeenLastCalledWith('token');
    expect(startRetrieval).toHaveBeenCalledTimes(1);
  });

  it('stays on the notice when the door is still open at CHECK AGAIN', async () => {
    const getBill = vi.fn<GetBill>().mockResolvedValue({ kind: 'door_open' });
    const { user } = renderFlow(getBill);
    await enterNumberAndPin(user);
    await screen.findByText(TITLE);

    await user.click(screen.getByRole('button', { name: 'CHECK AGAIN' }));

    expect(getBill).toHaveBeenCalledTimes(2);
    expect(screen.getByText(TITLE)).toBeTruthy();
    expect(screen.queryByText('BOOKING FOUND!')).toBeNull();
  });

  it('sends one request even if CHECK AGAIN is tapped twice', async () => {
    const pending = new Promise<Awaited<ReturnType<GetBill>>>(() => undefined);
    const getBill = vi.fn<GetBill>().mockResolvedValueOnce({ kind: 'door_open' }).mockReturnValue(pending);
    const { user } = renderFlow(getBill);
    await enterNumberAndPin(user);
    await screen.findByText(TITLE);

    await user.dblClick(screen.getByRole('button', { name: 'CHECK AGAIN' }));

    expect(getBill).toHaveBeenCalledTimes(2);
  });

  it('tells the customer when the session ended while they were closing the door', async () => {
    const getBill = vi.fn<GetBill>().mockResolvedValueOnce({ kind: 'door_open' }).mockResolvedValueOnce({ kind: 'session_ended' });
    const { user } = renderFlow(getBill);
    await enterNumberAndPin(user);
    await screen.findByText(TITLE);

    await user.click(screen.getByRole('button', { name: 'CHECK AGAIN' }));

    expect(await screen.findByText('Session ended')).toBeTruthy();
  });

  it('goes Home from the notice', async () => {
    const { user } = renderFlow(vi.fn<GetBill>().mockResolvedValue({ kind: 'door_open' }));
    await enterNumberAndPin(user);
    await screen.findByText(TITLE);

    await user.click(screen.getByRole('button', { name: 'BACK TO HOME' }));

    expect(screen.getByText(HOME)).toBeTruthy();
  });
});

describe('the door was opened again after the bill was shown', () => {
  it('shows the same notice when the unlock is refused, and CHECK AGAIN brings the bill back', async () => {
    const getBill = vi.fn<GetBill>().mockResolvedValue({ kind: 'ok', bill: ON_TIME });
    const checkout = vi.fn<Checkout>().mockResolvedValueOnce({ kind: 'door_open' }).mockResolvedValueOnce(UNLOCKED);
    const { user } = renderFlow(getBill, checkout);
    await enterNumberAndPin(user);
    await screen.findByText('BOOKING FOUND!');

    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));
    expect(await screen.findByText(TITLE)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'CHECK AGAIN' }));
    expect(await screen.findByText('BOOKING FOUND!')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'UNLOCK LOCKER #10' }));
    expect(await screen.findByText('Locker #10 is open')).toBeTruthy();
    expect(checkout).toHaveBeenCalledTimes(2);
  });
});
