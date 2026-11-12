import { screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MobileScreen } from '../../src/screens/MobileScreen';
import { renderWithLanguage } from '../helpers/render-with-language';

function setup() {
  const onBack = vi.fn();
  const onHelp = vi.fn();
  const onContinue = vi.fn();
  renderWithLanguage(<MobileScreen onBack={onBack} onHelp={onHelp} onContinue={onContinue} />);
  return { onBack, onHelp, onContinue, user: userEvent.setup() };
}

async function tap(user: UserEvent, digits: string): Promise<void> {
  for (const digit of digits) {
    await user.click(screen.getByRole('button', { name: digit }));
  }
}

describe('MobileScreen', () => {
  it('shows the heading, the hint and the empty field', () => {
    setup();
    expect(screen.getByText('Enter Your Registered Mobile Number')).toBeTruthy();
    expect(screen.getByText('Enter the number you used when you stored your belongings')).toBeTruthy();
    expect(screen.getByText('Enter 10-digit mobile number')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the typed number in groups and passes the digits on Continue', async () => {
    const { onContinue, user } = setup();
    await tap(user, '9876543210');
    expect(screen.getByText('98765 43210')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onContinue).toHaveBeenCalledWith('9876543210');
  });

  it('ignores digits after the 10th', async () => {
    const { user } = setup();
    await tap(user, '98765432101');
    expect(screen.getByText('98765 43210')).toBeTruthy();
  });

  it('deletes the last digit and clears everything', async () => {
    const { user } = setup();
    await tap(user, '98');
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('9', { selector: 'p' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText('Enter 10-digit mobile number')).toBeTruthy();
  });

  it('shows an error and does not continue when the number is incomplete', async () => {
    const { onContinue, user } = setup();
    await tap(user, '98');
    await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
    expect(onContinue).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe('Enter a valid 10-digit mobile number');
  });

  it('shows an error straight away for a first digit no mobile number starts with', async () => {
    const { user } = setup();
    await tap(user, '5');
    expect(screen.getByRole('alert').textContent).toBe('Enter a valid 10-digit mobile number');
  });

  it('shows the error in Hindi after switching language', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'हिंदी' }));
    await tap(user, '5');
    expect(screen.getByRole('alert').textContent).toBe('मान्य 10 अंकों का मोबाइल नंबर दर्ज करें');
  });
});
