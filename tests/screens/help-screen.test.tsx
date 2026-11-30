import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { HelpScreen } from '../../src/screens/HelpScreen';
import { renderWithLanguage } from '../helpers/render-with-language';

describe('HelpScreen', () => {
  it('shows the support number when one is configured', () => {
    renderWithLanguage(<HelpScreen onBack={() => undefined} supportPhone="+91 98765 43210" />);
    expect(screen.getByText('Need Assistance?')).toBeTruthy();
    expect(screen.getByText('Call MLock Support:')).toBeTruthy();
    expect(screen.getByText('+91 98765 43210')).toBeTruthy();
  });

  it('shows a plain message instead of an invented number when none is configured', () => {
    renderWithLanguage(<HelpScreen onBack={() => undefined} supportPhone={null} />);
    expect(screen.getByText('Please contact MLock support.')).toBeTruthy();
    expect(screen.queryByText(/Call MLock Support/)).toBeNull();
  });

  it('goes back when the back button is pressed', async () => {
    const user = userEvent.setup();
    const onBack = vi.fn();
    renderWithLanguage(<HelpScreen onBack={onBack} supportPhone={null} />);
    await user.click(screen.getByRole('button', { name: 'Go back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
