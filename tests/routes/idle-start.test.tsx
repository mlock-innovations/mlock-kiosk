import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

const neverCalled = () => Promise.reject(new Error('not expected in this test'));
const HOME = "India's Smart Locker Station";
const IDLE_TITLE = 'Store your bag';
const IDLE_SECONDS = 10;

function renderAt(path: string) {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <KioskRoutes startRetrieval={neverCalled} getBill={neverCalled} checkout={neverCalled} minSearchMs={0} idleSeconds={IDLE_SECONDS} />
      </MemoryRouter>
    </LanguageProvider>,
  );
}

function wait(seconds: number): void {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000);
  });
}

describe('the idle animation on Home', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts when Home has been left untouched for the whole wait', () => {
    renderAt('/');

    wait(IDLE_SECONDS - 1);
    expect(screen.getByText(HOME)).toBeTruthy();
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(2);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
    expect(screen.queryByText(HOME)).toBeNull();
  });

  it('starts the wait again after every touch on Home', () => {
    renderAt('/');

    wait(8);
    fireEvent.pointerDown(document.body);
    wait(8);
    expect(screen.getByText(HOME)).toBeTruthy();
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(3);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('goes back to Home when touched, and waits the full time again', () => {
    renderAt('/');
    wait(IDLE_SECONDS + 1);

    fireEvent.click(screen.getByRole('button', { name: 'Touch anywhere to start' }));
    expect(screen.getByText(HOME)).toBeTruthy();

    wait(IDLE_SECONDS - 1);
    expect(screen.getByText(HOME)).toBeTruthy();
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();

    wait(2);
    expect(screen.getByText(IDLE_TITLE)).toBeTruthy();
  });

  it('does not use the Home wait on the other screens', () => {
    renderAt('/mobile');

    wait(IDLE_SECONDS + 5);

    expect(screen.getByRole('button', { name: 'CONTINUE' })).toBeTruthy();
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();
  });

  it('stops using the Home wait once the customer leaves Home', () => {
    renderAt('/');

    fireEvent.click(screen.getByRole('button', { name: /TOUCH HERE TO RETRIEVE/ }));
    wait(IDLE_SECONDS + 5);

    expect(screen.getByRole('button', { name: 'CONTINUE' })).toBeTruthy();
    expect(screen.queryByText(IDLE_TITLE)).toBeNull();
  });
});
