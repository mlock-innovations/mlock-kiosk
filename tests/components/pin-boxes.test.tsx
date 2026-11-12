import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PinBoxes } from '../../src/components/PinBoxes';

function states(): string[] {
  return Array.from(screen.getByTestId('pin-boxes').children).flatMap((cell) =>
    cell instanceof HTMLElement ? [cell.dataset.state ?? ''] : [],
  );
}

describe('PinBoxes', () => {
  it('shows six boxes with the first one active when nothing is entered', () => {
    render(<PinBoxes enteredCount={0} isWrong={false} />);
    expect(states()).toEqual(['active', 'empty', 'empty', 'empty', 'empty', 'empty']);
  });

  it('fills the entered boxes and moves the cursor to the next one', () => {
    render(<PinBoxes enteredCount={2} isWrong={false} />);
    expect(states()).toEqual(['filled', 'filled', 'active', 'empty', 'empty', 'empty']);
  });

  it('shows every entered box as wrong and no cursor when the PIN is wrong', () => {
    render(<PinBoxes enteredCount={6} isWrong />);
    expect(states()).toEqual(['error', 'error', 'error', 'error', 'error', 'error']);
  });
});
