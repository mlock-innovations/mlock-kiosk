import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KioskApi, StartRetrievalOutcome } from '../../src/api/kiosk-api';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import type { BookingBill } from '../../src/lib/bill';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

type GetBill = KioskApi['getBill'];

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

const neverCalled = () => Promise.reject(new Error('not expected in this test'));
const HOME = "India's Smart Locker Station";
const IDLE_TITLE = 'Store your bag';
const BOOKING_FOUND = 'BOOKING FOUND!';
const CLOSE_THE_DOOR = 'Please close the locker door';
/** The Home wait. The screens with no countdown of their own wait twice this long. */
const IDLE_SECONDS = 10;
const QUIET_SECONDS = IDLE_SECONDS * 2;

interface Options {
  outcome?: StartRetrievalOutcome;
  getBill?: GetBill;
}

function renderAt(path: string, options: Options = {}) {
  const started: StartRetrievalOutcome = { kind: 'started', sessionToken: 'token', expiresInSeconds: 600, pinIsTemporary: false };
  const getBill = options.getBill ?? vi.fn<GetBill>().mockResolvedValue({ kind: 'ok', bill: ON_TIME });
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <KioskRoutes
          startRetrieval={vi.fn().mockResolvedValue(options.outcome ?? started)}
          getBill={getBill}
          checkout={neverCalled}
          minSearchMs={0}
          idleSeconds={IDLE_SECONDS}
        />
      </MemoryRouter>
    </LanguageProvider>,
  );
}

function wait(seconds: number): void {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

/** Lets the pending answers (the search, the bill) arrive. */
async function settle(): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10);
  });
}

/** A real touch is a press followed by a click, and the idle wait listens for the press. */
function press(name: string | RegExp): void {
  const button = screen.getByRole('button', { name });
  fireEvent.pointerDown(button);
  fireEvent.click(button);
}

function typeDigits(digits: string): void {
  for (const digit of digits) press(digit);
}

function enterNumber(): void {
  typeDigits('9876543210');
  press('CONTINUE');
}

function enterNumberAndPin(): void {
  enterNumber();
  typeDigits('123456');
  press('CONTINUE');
}

describe('the idle animation on screens with no countdown of their own', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts on the mobile number screen after twice the Home wait', () => {
    renderAt('/mobile');

    wait(QUIET_SECONDS - 1);
    expect(screen.getByRole('button', { name: 'CONTINUE' })).toBeTruthy();
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(2);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('starts the wait again after every touch', () => {
    renderAt('/mobile');

    wait(15);
    fireEvent.pointerDown(document.body);
    wait(15);
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(6);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('starts on the PIN screen', () => {
    renderAt('/mobile');
    enterNumber();

    wait(QUIET_SECONDS - 1);
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(2);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('starts on the Help screen', () => {
    renderAt('/help');

    wait(QUIET_SECONDS - 1);
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(2);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('starts on a notice with no booking behind it', async () => {
    renderAt('/mobile', { outcome: { kind: 'no_booking' } });
    enterNumberAndPin();
    await settle();
    expect(screen.getByRole('button', { name: 'BACK TO HOME' })).toBeTruthy();

    wait(QUIET_SECONDS - 1);
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(2);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('goes to Home when touched, as it does after the Home wait', () => {
    renderAt('/mobile');
    wait(QUIET_SECONDS + 1);

    fireEvent.click(screen.getByRole('button', { name: 'Touch anywhere to start' }));

    expect(screen.getByText(HOME)).toBeTruthy();
  });
});

describe('the screens that already end themselves', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is not interrupted on the bill (the PIN session timer ends it)', async () => {
    renderAt('/mobile');
    enterNumberAndPin();
    await settle();
    expect(screen.getByText(BOOKING_FOUND)).toBeTruthy();

    wait(60);

    expect(screen.getByText(BOOKING_FOUND)).toBeTruthy();
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();
  });

  it('is not interrupted on the close-the-door notice (it has a live PIN session)', async () => {
    renderAt('/mobile', { getBill: vi.fn<GetBill>().mockResolvedValue({ kind: 'door_open' }) });
    enterNumberAndPin();
    await settle();
    expect(screen.getByText(CLOSE_THE_DOOR)).toBeTruthy();

    wait(60);

    expect(screen.getByText(CLOSE_THE_DOOR)).toBeTruthy();
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();
  });
});
