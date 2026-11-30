import { act, render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { KioskApi, StartRetrievalOutcome } from '../../src/api/kiosk-api';
import type { BookingBill } from '../../src/lib/bill';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { KioskRoutes } from '../../src/routes/KioskRoutes';
import type { StartRetrieval } from '../../src/flow/use-retrieval-flow';

const STARTED: StartRetrievalOutcome = { kind: 'started', sessionToken: 'token', expiresInSeconds: 180, pinIsTemporary: false };
const BILL: BookingBill = {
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
const okBill: KioskApi['getBill'] = () => Promise.resolve({ kind: 'ok', bill: BILL });
const neverUnlocked: KioskApi['checkout'] = () => Promise.reject(new Error('not expected in this test'));

function renderFlow(startRetrieval: StartRetrieval, path = '/mobile') {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <KioskRoutes startRetrieval={startRetrieval} getBill={okBill} checkout={neverUnlocked} minSearchMs={0} />
      </MemoryRouter>
    </LanguageProvider>,
  );
  return userEvent.setup();
}

async function tap(user: UserEvent, digits: string): Promise<void> {
  for (const digit of digits) {
    await user.click(screen.getByRole('button', { name: digit }));
  }
}

async function reachPinScreen(user: UserEvent): Promise<void> {
  await tap(user, '9876543210');
  await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
}

async function submitPin(user: UserEvent, pin = '123456'): Promise<void> {
  await tap(user, pin);
  await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
}

describe('the retrieval flow', () => {
  it('sends the number with +91 and the PIN, then reaches the booking step', async () => {
    const start = vi.fn<StartRetrieval>().mockResolvedValue(STARTED);
    const user = renderFlow(start);
    await reachPinScreen(user);
    await submitPin(user);
    expect(await screen.findByText('BOOKING FOUND!')).toBeTruthy();
    expect(start).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledWith({ phone: '+919876543210', pin: '123456' });
  });

  it('shows the searching screen while the server is still working', async () => {
    let finish: ((outcome: StartRetrievalOutcome) => void) | undefined;
    const pending = new Promise<StartRetrievalOutcome>((resolve) => {
      finish = resolve;
    });
    const user = renderFlow(() => pending);
    await reachPinScreen(user);
    await submitPin(user);
    expect(await screen.findByText('Searching for your booking')).toBeTruthy();

    await act(async () => {
      finish?.({ kind: 'rejected' });
      await pending;
    });
    expect((await screen.findByRole('alert')).textContent).toBe('Incorrect PIN or mobile number');
  });

  it('comes back to the PIN screen with the refused PIN shown as wrong', async () => {
    const user = renderFlow(vi.fn<StartRetrieval>().mockResolvedValue({ kind: 'rejected' }));
    await reachPinScreen(user);
    await submitPin(user);
    expect((await screen.findByRole('alert')).textContent).toBe('Incorrect PIN or mobile number');
    expect(screen.getByText('Enter Your 6-Digit PIN')).toBeTruthy();
  });

  it('lets the customer fix the PIN and try again', async () => {
    const start = vi
      .fn<StartRetrieval>()
      .mockResolvedValueOnce({ kind: 'rejected' })
      .mockResolvedValueOnce(STARTED);
    const user = renderFlow(start);
    await reachPinScreen(user);
    await submitPin(user, '123456');
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    await submitPin(user, '654321');
    expect(await screen.findByText('BOOKING FOUND!')).toBeTruthy();
    expect(start).toHaveBeenLastCalledWith({ phone: '+919876543210', pin: '654321' });
  });

  it('shows "Too many attempts" when the number is locked, and goes Home', async () => {
    const user = renderFlow(vi.fn<StartRetrieval>().mockResolvedValue({ kind: 'locked' }));
    await reachPinScreen(user);
    await submitPin(user);
    expect(await screen.findByText('Too many attempts')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'BACK TO HOME' }));
    expect(screen.getByText("India's Smart Locker Station")).toBeTruthy();
  });

  it('shows "No booking found" and lets the customer try another number', async () => {
    const user = renderFlow(vi.fn<StartRetrieval>().mockResolvedValue({ kind: 'no_booking' }));
    await reachPinScreen(user);
    await submitPin(user);
    expect(await screen.findByText('No booking found')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'TRY ANOTHER NUMBER' }));
    expect(screen.getByText('Enter Your Registered Mobile Number')).toBeTruthy();
    expect(screen.getByText('Enter 10-digit mobile number')).toBeTruthy();
  });

  it('asks the customer to wait when the kiosk is going too fast', async () => {
    const user = renderFlow(vi.fn<StartRetrieval>().mockResolvedValue({ kind: 'busy' }));
    await reachPinScreen(user);
    await submitPin(user);
    expect(await screen.findByText('Please wait a moment')).toBeTruthy();
  });

  it('offers Try again when the server cannot be reached, keeping the number', async () => {
    const user = renderFlow(vi.fn<StartRetrieval>().mockResolvedValue({ kind: 'unavailable' }));
    await reachPinScreen(user);
    await submitPin(user);
    expect(await screen.findByText("We couldn't check your booking")).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'TRY AGAIN' }));
    expect(screen.getByText('Enter Your 6-Digit PIN')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('treats an unexpected crash of the search as unavailable', async () => {
    const user = renderFlow(vi.fn<StartRetrieval>().mockRejectedValue(new Error('boom')));
    await reachPinScreen(user);
    await submitPin(user);
    expect(await screen.findByText("We couldn't check your booking")).toBeTruthy();
  });

  it.each(['/searching', '/notice', '/booking'])('sends a visitor who reaches %s without a search back to Home', (path) => {
    renderFlow(vi.fn<StartRetrieval>(), path);
    expect(screen.getByText("India's Smart Locker Station")).toBeTruthy();
  });
});
