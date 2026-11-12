import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NoticeScreen } from '../../src/screens/NoticeScreen';
import { renderWithLanguage } from '../helpers/render-with-language';

function setup(withSecondary: boolean) {
  const onPrimary = vi.fn();
  const onSecondary = vi.fn();
  const onHelp = vi.fn();
  renderWithLanguage(
    <NoticeScreen
      tone="warning"
      titleKey="noticeNoBookingTitle"
      messageKey="noticeNoBookingMessage"
      primary={{ labelKey: 'tryAnotherNumber', onPress: onPrimary }}
      secondary={withSecondary ? { labelKey: 'backToHome', onPress: onSecondary } : null}
      onHelp={onHelp}
    />,
  );
  return { onPrimary, onSecondary, onHelp, user: userEvent.setup() };
}

describe('NoticeScreen', () => {
  it('shows the title and the message', () => {
    setup(true);
    expect(screen.getByText('No booking found')).toBeTruthy();
    expect(screen.getByText(/We couldn't find a booking for this number at this station/)).toBeTruthy();
  });

  it('calls the primary action', async () => {
    const { onPrimary, user } = setup(true);
    await user.click(screen.getByRole('button', { name: 'TRY ANOTHER NUMBER' }));
    expect(onPrimary).toHaveBeenCalledTimes(1);
  });

  it('calls the secondary action', async () => {
    const { onSecondary, user } = setup(true);
    await user.click(screen.getByRole('button', { name: 'BACK TO HOME' }));
    expect(onSecondary).toHaveBeenCalledTimes(1);
  });

  it('has no secondary button when none is given', () => {
    setup(false);
    expect(screen.queryByRole('button', { name: 'BACK TO HOME' })).toBeNull();
  });

  it('calls the help action', async () => {
    const { onHelp, user } = setup(true);
    await user.click(screen.getByRole('button', { name: 'Need Help?' }));
    expect(onHelp).toHaveBeenCalledTimes(1);
  });
});
