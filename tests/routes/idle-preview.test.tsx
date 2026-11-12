import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

const neverCalled = () => Promise.reject(new Error('not expected in this test'));
const HOME = "India's Smart Locker Station";

function renderAt(path: string, devPreview: boolean) {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <KioskRoutes startRetrieval={neverCalled} getBill={neverCalled} checkout={neverCalled} minSearchMs={0} devPreview={devPreview} />
      </MemoryRouter>
    </LanguageProvider>,
  );
}

describe('dev preview of the idle animation', () => {
  it('shows the idle animation at /dev/idle in development', () => {
    renderAt('/dev/idle', true);

    expect(screen.getByText('Store your bag')).toBeTruthy();
  });

  it('goes to Home when touched', () => {
    renderAt('/dev/idle', true);

    fireEvent.click(screen.getByRole('button', { name: 'Touch anywhere to start' }));

    expect(screen.getByText(HOME)).toBeTruthy();
  });

  it('does not exist on a real kiosk', () => {
    renderAt('/dev/idle', false);

    expect(screen.getByText(HOME)).toBeTruthy();
    expect(screen.queryByText('Store your bag')).toBeNull();
  });
});
