import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

const neverCalled = () => Promise.reject(new Error('not expected in this test'));

function renderAt(path: string, devPreview: boolean) {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <KioskRoutes startRetrieval={neverCalled} getBill={neverCalled} checkout={neverCalled} minSearchMs={0} devPreview={devPreview} />
      </MemoryRouter>
    </LanguageProvider>,
  );
}

describe('dev preview of the wallet and unlocked screens', () => {
  it('shows the wallet screen at /dev/wallet/<name> in development', () => {
    renderAt('/dev/wallet/wallet', true);
    expect(screen.getByText('Payment from your wallet')).toBeTruthy();
    expect(screen.getByTestId('outstanding-notice')).toBeTruthy();
  });

  it('shows the wallet covering everything at /dev/wallet/covered', () => {
    renderAt('/dev/wallet/covered', true);
    expect(screen.getByTestId('wallet-covers')).toBeTruthy();
  });

  it('shows the unlocked screen at /dev/unlocked in development', () => {
    renderAt('/dev/unlocked', true);
    expect(screen.getByText('Locker #10 is open')).toBeTruthy();
  });

  it('goes Home for an unknown wallet sample', () => {
    renderAt('/dev/wallet/nope', true);
    expect(screen.getByText("India's Smart Locker Station")).toBeTruthy();
  });

  it('does not exist on a real kiosk', () => {
    renderAt('/dev/wallet/wallet', false);
    expect(screen.getByText("India's Smart Locker Station")).toBeTruthy();
    renderAt('/dev/unlocked', false);
    expect(screen.queryByText('Locker #10 is open')).toBeNull();
  });
});
