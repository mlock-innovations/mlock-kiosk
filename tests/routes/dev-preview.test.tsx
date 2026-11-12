import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

function renderAt(path: string, devPreview: boolean) {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <KioskRoutes
          startRetrieval={() => Promise.reject(new Error('not expected in this test'))}
          getBill={() => Promise.reject(new Error('not expected in this test'))}
          checkout={() => Promise.reject(new Error('not expected in this test'))}
          minSearchMs={0}
          devPreview={devPreview}
        />
      </MemoryRouter>
    </LanguageProvider>,
  );
}

describe('development preview routes', () => {
  it('shows each sample bill while developing', () => {
    renderAt('/dev/bill/empty', true);
    expect(screen.getByText('BOOKING FOUND!')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'CONTINUE TO PAYMENT' })).toBeTruthy();
  });

  it('goes Home for an unknown sample', () => {
    renderAt('/dev/bill/nope', true);
    expect(screen.getByText("India's Smart Locker Station")).toBeTruthy();
  });

  it('does not exist on a real kiosk', () => {
    renderAt('/dev/bill/paid', false);
    expect(screen.getByText("India's Smart Locker Station")).toBeTruthy();
  });
});
