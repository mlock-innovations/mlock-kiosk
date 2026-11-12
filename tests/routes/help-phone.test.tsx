import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { KioskRoutes } from '../../src/routes/KioskRoutes';

const neverCalled = () => Promise.reject(new Error('not expected in this test'));

function renderHelp(supportPhone: string | null) {
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={['/help']}>
        <KioskRoutes startRetrieval={neverCalled} getBill={neverCalled} checkout={neverCalled} minSearchMs={0} supportPhone={supportPhone} />
      </MemoryRouter>
    </LanguageProvider>,
  );
}

describe('the support number on the Help screen', () => {
  it('shows the number it is given', () => {
    renderHelp('1800 111 111');

    expect(screen.getByText('1800 111 111')).toBeTruthy();
  });

  it('asks the customer to contact support when there is no number', () => {
    renderHelp(null);

    expect(screen.getByText('Please contact MLock support.')).toBeTruthy();
  });
});
