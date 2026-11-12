import { render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { KioskApi, StartRetrievalOutcome } from '../../src/api/kiosk-api';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import type { BookingBill } from '../../src/lib/bill';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

type GetBill = KioskApi['getBill'];
type GetBillOutcome = Awaited<ReturnType<GetBill>>;

const STARTED: StartRetrievalOutcome = { kind: 'started', sessionToken: 'token', expiresInSeconds: 180, pinIsTemporary: false };

const BASE: BookingBill = {
  lockerNumber: '10',
  lockerSize: 'phone',
  checkInAt: new Date('2026-10-26T04:30:00Z'),
  bookedMinutes: 60,
  overdueMinutes: 4,
  ratePerHourPaise: 6000,
  advancePaidPaise: 6000,
  overduePaise: 400,
  walletBalancePaise: 20000,
};
const OLDER = BASE;
const NEWER: BookingBill = { ...BASE, overdueMinutes: 9, overduePaise: 900 };

function renderFlow(getBill: GetBill) {
  const checkout = vi.fn();
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={['/mobile']}>
        <KioskRoutes startRetrieval={vi.fn().mockResolvedValue(STARTED)} getBill={getBill} checkout={checkout} minSearchMs={0} unlockedSeconds={1} />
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

async function reachBill(user: UserEvent): Promise<void> {
  await tap(user, '9876543210');
  await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
  await tap(user, '123456');
  await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
  await screen.findByText('BOOKING FOUND!');
}

describe('opening the wallet screen reloads the bill', () => {
  it('shows the fresh overdue amount, not the one from when the bill first loaded', async () => {
    const getBill = vi.fn<GetBill>().mockResolvedValueOnce({ kind: 'ok', bill: OLDER }).mockResolvedValueOnce({ kind: 'ok', bill: NEWER });
    const { user } = renderFlow(getBill);
    await reachBill(user);

    await user.click(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' }));

    await screen.findByText('Payment from your wallet');
    expect(screen.getByTestId('wallet-overdue').textContent).toContain('9');
    expect(screen.getByTestId('wallet-overdue').textContent).not.toContain('4');
    expect(getBill).toHaveBeenCalledTimes(2);
    expect(getBill).toHaveBeenLastCalledWith('token');
  });

  it('shows "Please close the locker door" if the door was opened again meanwhile, and charges nothing', async () => {
    const getBill = vi.fn<GetBill>().mockResolvedValueOnce({ kind: 'ok', bill: OLDER }).mockResolvedValueOnce({ kind: 'door_open' });
    const { user, checkout } = renderFlow(getBill);
    await reachBill(user);

    await user.click(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' }));

    expect(await screen.findByText('Please close the locker door')).toBeTruthy();
    expect(checkout).not.toHaveBeenCalled();
  });

  it('tells the customer when the session ended meanwhile', async () => {
    const getBill = vi.fn<GetBill>().mockResolvedValueOnce({ kind: 'ok', bill: OLDER }).mockResolvedValueOnce({ kind: 'session_ended' });
    const { user } = renderFlow(getBill);
    await reachBill(user);

    await user.click(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' }));

    expect(await screen.findByText('Session ended')).toBeTruthy();
  });

  it('still opens the wallet screen with the earlier bill if the reload fails', async () => {
    const getBill = vi.fn<GetBill>().mockResolvedValueOnce({ kind: 'ok', bill: OLDER }).mockResolvedValueOnce({ kind: 'unavailable' });
    const { user } = renderFlow(getBill);
    await reachBill(user);

    await user.click(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' }));

    await screen.findByText('Payment from your wallet');
    expect(screen.getByTestId('wallet-overdue').textContent).toContain('4');
  });

  it('sends one reload even if the button is tapped twice', async () => {
    const pending = new Promise<GetBillOutcome>(() => undefined);
    const getBill = vi.fn<GetBill>().mockResolvedValueOnce({ kind: 'ok', bill: OLDER }).mockReturnValue(pending);
    const { user } = renderFlow(getBill);
    await reachBill(user);

    await user.dblClick(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' }));

    expect(getBill).toHaveBeenCalledTimes(2);
  });
});
