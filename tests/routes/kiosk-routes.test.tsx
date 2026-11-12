import { render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

function renderAt(path: string) {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <KioskRoutes startRetrieval={neverCalled} getBill={neverCalled} checkout={neverCalled} minSearchMs={0} />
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

const neverCalled = () => Promise.reject(new Error("not expected in this test"));
const HOME = "India's Smart Locker Station";
const MOBILE = 'Enter Your Registered Mobile Number';
const PIN = 'Enter Your 6-Digit PIN';
const HELP = 'Need Assistance?';

describe('KioskRoutes', () => {
  it('opens the mobile number screen from Home', async () => {
    const user = renderAt('/');
    expect(screen.getByText(HOME)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'TOUCH HERE TO RETRIEVE YOUR BELONGINGS' }));
    expect(screen.getByText(MOBILE)).toBeTruthy();
  });

  it('goes back to Home from the mobile number screen', async () => {
    const user = renderAt('/mobile');
    await user.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByText(HOME)).toBeTruthy();
  });

  it('opens Help from Home and returns to Home', async () => {
    const user = renderAt('/');
    await user.click(screen.getByRole('button', { name: 'Need Help?' }));
    expect(screen.getByText(HELP)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByText(HOME)).toBeTruthy();
  });

  it('opens Help from the mobile number screen and returns to it', async () => {
    const user = renderAt('/mobile');
    await user.click(screen.getByRole('button', { name: 'Need Help?' }));
    expect(screen.getByText(HELP)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByText(MOBILE)).toBeTruthy();
  });

  it('never shows an empty page: an unknown address goes to Home', () => {
    renderAt('/does-not-exist');
    expect(screen.getByText(HOME)).toBeTruthy();
  });

  it('opens the PIN screen after a valid mobile number', async () => {
    const user = renderAt('/mobile');
    await tap(user, '9876543210');
    await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
    expect(screen.getByText(PIN)).toBeTruthy();
  });

  it('sends a visitor who reaches the PIN address without a number back to Home', () => {
    renderAt('/pin');
    expect(screen.getByText(HOME)).toBeTruthy();
  });

  it('goes back from the PIN screen to the mobile number screen', async () => {
    const user = renderAt('/mobile');
    await tap(user, '9876543210');
    await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
    await user.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByText(MOBILE)).toBeTruthy();
  });
});
