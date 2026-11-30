import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

const neverCalled = () => Promise.reject(new Error('not expected in this test'));

function renderPreview(walletSeconds?: number) {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={['/dev/wallet/wallet']}>
        <KioskRoutes
          startRetrieval={neverCalled}
          getBill={neverCalled}
          checkout={neverCalled}
          minSearchMs={0}
          devPreview
          {...(walletSeconds !== undefined ? { walletSeconds } : {})}
        />
      </MemoryRouter>
    </LanguageProvider>,
  );
}

describe('the wallet preview counts down like the real payment screen', () => {
  it('shows the one-minute countdown', () => {
    renderPreview();

    expect(screen.getByText('Please unlock within 60s')).toBeTruthy();
  });

  it('goes Home when the time is up', async () => {
    renderPreview(1);

    expect(await screen.findByText("India's Smart Locker Station", {}, { timeout: 3000 })).toBeTruthy();
  });
});
