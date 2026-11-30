import { screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PinScreen } from '../../src/screens/PinScreen';
import { renderWithLanguage } from '../helpers/render-with-language';

function setup(rejectedPin: string | null = null) {
  const onBack = vi.fn();
  const onHelp = vi.fn();
  const onSubmit = vi.fn();
  renderWithLanguage(<PinScreen onBack={onBack} onHelp={onHelp} onSubmit={onSubmit} rejectedPin={rejectedPin} />);
  return { onBack, onHelp, onSubmit, user: userEvent.setup() };
}

async function tap(user: UserEvent, digits: string): Promise<void> {
  for (const digit of digits) {
    await user.click(screen.getByRole('button', { name: digit }));
  }
}

function boxStates(): string[] {
  return Array.from(screen.getByTestId('pin-boxes').children).flatMap((cell) =>
    cell instanceof HTMLElement ? [cell.dataset.state ?? ''] : [],
  );
}

function continueIsDisabled(): boolean {
  return screen.getByRole('button', { name: 'CONTINUE' }).hasAttribute('disabled');
}

describe('PinScreen', () => {
  it('shows the heading and the hint, with Continue disabled', () => {
    setup();
    expect(screen.getByText('Enter Your 6-Digit PIN')).toBeTruthy();
    expect(screen.getByText('The PIN you set when you stored your belongings')).toBeTruthy();
    expect(continueIsDisabled()).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('submits the 6 digits when Continue is pressed', async () => {
    const { onSubmit, user } = setup();
    await tap(user, '123456');
    expect(continueIsDisabled()).toBe(false);
    await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith('123456');
  });

  it('ignores a 7th digit', async () => {
    const { onSubmit, user } = setup();
    await tap(user, '1234567');
    await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
    expect(onSubmit).toHaveBeenCalledWith('123456');
  });

  it('keeps Continue disabled and submits nothing with only 5 digits', async () => {
    const { onSubmit, user } = setup();
    await tap(user, '12345');
    expect(continueIsDisabled()).toBe(true);
    await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('deletes the last digit and clears everything', async () => {
    const { user } = setup();
    await tap(user, '12');
    expect(boxStates()).toEqual(['filled', 'filled', 'active', 'empty', 'empty', 'empty']);
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(boxStates()).toEqual(['filled', 'active', 'empty', 'empty', 'empty', 'empty']);
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(boxStates()).toEqual(['active', 'empty', 'empty', 'empty', 'empty', 'empty']);
  });

  it('comes back showing the refused PIN as wrong, cannot send it again, and recovers when edited', async () => {
    const { onSubmit, user } = setup('123456');
    expect(screen.getByRole('alert').textContent).toBe('Incorrect PIN or mobile number');
    expect(boxStates()).toEqual(['error', 'error', 'error', 'error', 'error', 'error']);
    expect(continueIsDisabled()).toBe(true);
    await user.click(screen.getByRole('button', { name: 'CONTINUE' }));
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(boxStates()).toEqual(['filled', 'filled', 'filled', 'filled', 'filled', 'active']);
  });

  it('shows the heading in Hindi after switching language', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: 'हिंदी' }));
    expect(screen.getByText('अपना 6 अंकों का पिन दर्ज करें')).toBeTruthy();
  });
});
