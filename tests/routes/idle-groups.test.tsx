import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

// Each group of screens has its own idle time, set in the admin panel, and the chosen idle style reaches the idle screen.

const neverCalled = () => Promise.reject(new Error('not expected in this test'));
const IDLE_TITLE = 'Store your bag';
const HOME = "India's Smart Locker Station";
const HOME_SECONDS = 10;
const QUIET_SECONDS = 25;
const HELP_SECONDS = 40;

interface Extra {
  idleMode?: string;
  idleMessages?: readonly string[];
}

function renderAt(path: string, extra: Extra = {}) {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <KioskRoutes
          startRetrieval={neverCalled}
          getBill={neverCalled}
          checkout={neverCalled}
          minSearchMs={0}
          idleSeconds={HOME_SECONDS}
          quietIdleSeconds={QUIET_SECONDS}
          helpIdleSeconds={HELP_SECONDS}
          {...extra}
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

/** A real touch is a press followed by a click, and the idle wait listens for the press. */
function press(name: string | RegExp): void {
  const button = screen.getByRole('button', { name });
  fireEvent.pointerDown(button);
  fireEvent.click(button);
}

function enterNumber(): void {
  for (const digit of '9876543210') press(digit);
  press('CONTINUE');
}

describe('one idle time per group of screens', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('Home uses the Home time', () => {
    renderAt('/');

    wait(HOME_SECONDS - 1);
    expect(screen.getByText(HOME)).toBeTruthy();

    wait(2);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('the mobile number screen uses the quiet-screen time', () => {
    renderAt('/mobile');

    wait(QUIET_SECONDS - 1);
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(2);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('the PIN screen uses the quiet-screen time', () => {
    renderAt('/mobile');
    enterNumber();

    wait(QUIET_SECONDS - 1);
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(2);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('the Help screen uses its own time, not the quiet-screen time', () => {
    renderAt('/help');

    wait(QUIET_SECONDS + 5);
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(HELP_SECONDS - (QUIET_SECONDS + 5) - 1);
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(2);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('a touch on the Help screen starts its wait again', () => {
    renderAt('/help');

    wait(30);
    fireEvent.pointerDown(document.body);
    wait(30);
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(11);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });
});

describe('the idle style reaches the idle screen', () => {
  it('shows the logo style', () => {
    renderAt('/idle', { idleMode: 'logo' });

    expect(screen.getByAltText('MLock')).toBeTruthy();
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();
  });

  it('shows the messages style', () => {
    renderAt('/idle', { idleMode: 'messages', idleMessages: ['Lockers open 24 hours'] });

    expect(screen.getByText('Lockers open 24 hours')).toBeTruthy();
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();
  });

  it('shows the animation for a style it does not know', () => {
    renderAt('/idle', { idleMode: 'hologram' });

    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('shows the animation when no style is given', () => {
    renderAt('/idle');

    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });
});
