import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { QrCode } from '../../src/components/QrCode';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { KioskRoutes } from '../../src/routes/KioskRoutes';
import { IdleScreen } from '../../src/screens/IdleScreen';

const ADDRESS = 'https://mlock.example/get-app';
const CAPTION = 'Scan to get the MLock app';
const neverCalled = () => Promise.reject(new Error('not expected in this test'));

function renderIdle(appUrl: string | null | undefined, onWake: () => void = vi.fn()) {
  return render(
    <LanguageProvider>{appUrl === undefined ? <IdleScreen onWake={onWake} /> : <IdleScreen onWake={onWake} appUrl={appUrl} />}</LanguageProvider>,
  );
}

function renderIdleRoute(appLandingUrl: string | null) {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={['/idle']}>
        <KioskRoutes startRetrieval={neverCalled} getBill={neverCalled} checkout={neverCalled} minSearchMs={0} appLandingUrl={appLandingUrl} />
      </MemoryRouter>
    </LanguageProvider>,
  );
}

describe('the QR code on the idle screen', () => {
  it('shows the code and a short line telling people to scan it', () => {
    renderIdle(ADDRESS);

    expect(screen.getByRole('img', { name: CAPTION })).toBeTruthy();
    expect(screen.getByText(CAPTION)).toBeTruthy();
  });

  it('shows no code and no line when there is no address', () => {
    for (const appUrl of [undefined, null]) {
      const { unmount } = renderIdle(appUrl);

      expect(screen.queryByRole('img', { name: CAPTION })).toBeNull();
      expect(screen.queryByText(CAPTION)).toBeNull();
      unmount();
    }
  });

  it('draws the code for the address it is given', () => {
    const idle = renderIdle(ADDRESS);
    const alone = render(<QrCode value={ADDRESS} label="alone" />);

    const onScreen = idle.container.querySelector(`svg[aria-label="${CAPTION}"] path`)?.getAttribute('d');
    const expected = alone.container.querySelector('path')?.getAttribute('d');
    expect(onScreen).toBeTruthy();
    expect(onScreen).toBe(expected);
  });

  it('still wakes up when the code itself is touched', () => {
    const onWake = vi.fn();
    renderIdle(ADDRESS, onWake);

    fireEvent.click(screen.getByRole('img', { name: CAPTION }));

    expect(onWake).toHaveBeenCalledTimes(1);
  });
});

describe('the idle screen inside the kiosk', () => {
  it('shows the code for the address it was given', () => {
    renderIdleRoute(ADDRESS);

    expect(screen.getByRole('img', { name: CAPTION })).toBeTruthy();
  });

  it('shows no code when no address was given', () => {
    renderIdleRoute(null);

    expect(screen.getByRole('button', { name: 'Touch anywhere to start' })).toBeTruthy();
    expect(screen.queryByRole('img', { name: CAPTION })).toBeNull();
  });
});
