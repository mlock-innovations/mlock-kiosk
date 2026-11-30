import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConnectionGate } from '../../src/connection/ConnectionGate';
import type { ConnectionState } from '../../src/connection/use-kiosk-connection';
import { LanguageProvider } from '../../src/i18n/LanguageProvider';
import { renderWithLanguage } from '../helpers/render-with-language';

// What the customer sees for each connection verdict. The kiosk screens stay mounted underneath, so a short drop loses nothing.

type OfflineMode = 'block' | 'banner';

function show(state: ConnectionState, offlineMode: OfflineMode = 'block') {
  const gate = (current: ConnectionState) => (
    <ConnectionGate state={current} offlineMode={offlineMode}>
      <p>kiosk content</p>
    </ConnectionGate>
  );
  const view = renderWithLanguage(gate(state));
  // A re-render replaces the whole tree, so the language provider has to be put back around the gate.
  const change = (next: ConnectionState) => {
    view.rerender(<LanguageProvider>{gate(next)}</LanguageProvider>);
  };
  return { ...view, change };
}

function contentIsSwitchedOff(): boolean {
  return screen.getByText('kiosk content').closest('[inert]') !== null;
}

describe('the connection gate', () => {
  it.each<ConnectionState>(['checking', 'online'])('shows only the kiosk while the state is %s', (state) => {
    show(state);

    expect(screen.getByText('kiosk content')).toBeTruthy();
    expect(contentIsSwitchedOff()).toBe(false);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('covers the whole screen with "No connection" when offline in block mode', () => {
    show('offline', 'block');

    expect(screen.getByRole('alert').textContent).toContain('No connection');
    expect(screen.getByRole('alert').textContent).toContain('start working again by itself');
  });

  it('keeps the kiosk running but switched off underneath the offline screen', () => {
    show('offline', 'block');

    expect(screen.getByText('kiosk content')).toBeTruthy();
    expect(contentIsSwitchedOff()).toBe(true);
  });

  it('shows a banner and leaves the kiosk usable when offline in banner mode', () => {
    show('offline', 'banner');

    expect(screen.getByRole('status').textContent).toContain('new bookings are temporarily unavailable');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(contentIsSwitchedOff()).toBe(false);
  });

  it.each<OfflineMode>(['block', 'banner'])('covers the screen with "not available" when the key is refused in %s mode', (mode) => {
    show('unauthorized', mode);

    expect(screen.getByRole('alert').textContent).toContain("This station isn't available");
    expect(screen.getByRole('alert').textContent).toContain('ask station staff for help');
    expect(contentIsSwitchedOff()).toBe(true);
  });

  it('does not tell a refused station to check its internet', () => {
    show('unauthorized');

    expect(screen.getByRole('alert').textContent).not.toContain('No connection');
  });

  it('clears the offline screen when the connection comes back', () => {
    const { change } = show('offline', 'block');

    change('online');

    expect(screen.queryByRole('alert')).toBeNull();
    expect(contentIsSwitchedOff()).toBe(false);
  });

  it('clears the banner when the connection comes back', () => {
    const { change } = show('offline', 'banner');

    change('online');

    expect(screen.queryByRole('status')).toBeNull();
  });
});
