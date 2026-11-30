import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NumberPad } from '../../src/components/NumberPad';
import { renderWithLanguage } from '../helpers/render-with-language';

function setup() {
  const onDigit = vi.fn();
  const onBackspace = vi.fn();
  const onClear = vi.fn();
  renderWithLanguage(<NumberPad onDigit={onDigit} onBackspace={onBackspace} onClear={onClear} />);
  return { onDigit, onBackspace, onClear, user: userEvent.setup() };
}

describe('NumberPad', () => {
  it('reports every digit key', async () => {
    const { onDigit, user } = setup();
    const digits = '0123456789';
    for (const digit of digits) {
      await user.click(screen.getByRole('button', { name: digit }));
    }
    expect(onDigit).toHaveBeenCalledTimes(10);
    [...digits].forEach((digit, index) => {
      expect(onDigit).toHaveBeenNthCalledWith(index + 1, digit);
    });
  });

  it('reports the delete key', async () => {
    const { onBackspace, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onBackspace).toHaveBeenCalledTimes(1);
  });

  it('reports the clear key', async () => {
    const { onClear, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
